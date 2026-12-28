import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAIText } from "@/lib/ai.server";

export const updateCondition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id: string;
    label?: string | null;
    diagnosis_date?: string | null;
    status?: string;
    notes?: string | null;
    doctor_name?: string | null;
    specialty?: string | null;
  }) =>
    z.object({
      id: z.string().uuid(),
      label: z.string().max(120).nullable().optional(),
      diagnosis_date: z.string().nullable().optional(),
      status: z.enum(["active", "monitoring", "resolved"]).optional(),
      notes: z.string().max(2000).nullable().optional(),
      doctor_name: z.string().max(120).nullable().optional(),
      specialty: z.string().max(120).nullable().optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, doctor_name, specialty, ...rest } = data;
    const patch: {
      label?: string | null;
      diagnosis_date?: string | null;
      status?: string;
      notes?: string | null;
    } = {};
    if (rest.label !== undefined) patch.label = rest.label;
    if (rest.diagnosis_date !== undefined) patch.diagnosis_date = rest.diagnosis_date || null;
    if (rest.status !== undefined) patch.status = rest.status;
    if (rest.notes !== undefined) patch.notes = rest.notes;
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("conditions").update(patch).eq("id", id).eq("user_id", userId);
      if (error) throw new Error(error.message);
    }
    // If a doctor was provided, ensure a "visit-like" record exists so dashboards pick it up.
    if (doctor_name || specialty) {
      const { data: existing } = await supabase
        .from("visits")
        .select("id")
        .eq("user_id", userId)
        .eq("condition_id", id)
        .eq("is_upcoming", false)
        .limit(1)
        .maybeSingle();
      if (existing) {
        await supabase.from("visits").update({
          doctor_name: doctor_name ?? null,
          specialty: specialty ?? null,
        }).eq("id", existing.id);
      } else {
        await supabase.from("visits").insert({
          user_id: userId,
          condition_id: id,
          doctor_name: doctor_name ?? null,
          specialty: specialty ?? null,
          visited_at: new Date().toISOString(),
          is_upcoming: false,
        });
      }
    }
    return { ok: true };
  });

export const addConditionMilestone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { condition_id: string; occurred_at: string; title: string; notes?: string }) =>
    z.object({
      condition_id: z.string().uuid(),
      occurred_at: z.string().min(8),
      title: z.string().min(1).max(200),
      notes: z.string().max(1000).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase.from("condition_milestones").insert({
      user_id: userId,
      condition_id: data.condition_id,
      occurred_at: data.occurred_at,
      title: data.title,
      notes: data.notes ?? null,
    }).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const listConditionMilestones = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { condition_id: string }) => z.object({ condition_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows } = await supabase
      .from("condition_milestones")
      .select("*")
      .eq("user_id", userId)
      .eq("condition_id", data.condition_id)
      .order("occurred_at", { ascending: true });
    return rows ?? [];
  });

export const attachVisitToCondition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { visit_id: string; condition_id: string }) =>
    z.object({ visit_id: z.string().uuid(), condition_id: z.string().uuid() }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: visit, error } = await supabase
      .from("visits")
      .update({ condition_id: data.condition_id })
      .eq("id", data.visit_id)
      .eq("user_id", userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    // Add a milestone summarizing the attached visit
    const title = visit?.doctor_name
      ? `Visit · ${visit.specialty ?? "Doctor"} (${visit.doctor_name})`
      : `Visit logged${visit?.specialty ? ` (${visit.specialty})` : ""}`;
    await supabase.from("condition_milestones").insert({
      user_id: userId,
      condition_id: data.condition_id,
      occurred_at: (visit?.visited_at ?? new Date().toISOString()).slice(0, 10),
      title,
      notes: visit?.transcript ? visit.transcript.slice(0, 500) : null,
    });
    // Optionally update the condition note via AI summary
    if (visit?.transcript) {
      try {
        const summary = await callAIText([
          { role: "system", content: "You are Sage, a health coach. In ONE short sentence, summarize what this visit means for this specific condition. No diagnosis." },
          { role: "user", content: visit.transcript.slice(0, 2000) },
        ]);
        if (summary) {
          await supabase.from("conditions").update({ notes: summary.slice(0, 1000) }).eq("id", data.condition_id).eq("user_id", userId);
        }
      } catch {}
    }
    return { ok: true };
  });

export const refreshConditionsFromActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: profile }, { data: conditions }, { data: recent }] = await Promise.all([
      supabase.from("patient_profiles").select("sage_system_prompt, name").eq("id", userId).maybeSingle(),
      supabase.from("conditions").select("*").eq("user_id", userId).eq("status", "active"),
      supabase.from("check_ins").select("logged_at,mood_score,pain_score,symptoms,condition_metrics,ai_summary").eq("user_id", userId).order("logged_at", { ascending: false }).limit(7),
    ]);
    if (!conditions || conditions.length === 0) return { ok: true, updated: 0 };
    const userPrompt = profile?.sage_system_prompt ? `\n\nUser instruction for tone: ${profile.sage_system_prompt}` : "";
    let updated = 0;
    for (const c of conditions) {
      try {
        const summary = await callAIText([
          { role: "system", content: `You are Sage, an empathetic health coach. Write ONE short sentence (<200 chars) describing the current status of this condition based on the patient's recent check-ins. No diagnosis. Plain language.${userPrompt}` },
          { role: "user", content: JSON.stringify({
            condition: { type: c.condition_type, label: c.label, diagnosed: c.diagnosis_date },
            recent: (recent ?? []).slice(0, 5),
          }) },
        ]);
        if (summary && summary.trim()) {
          await supabase.from("conditions").update({ notes: summary.trim().slice(0, 500) }).eq("id", c.id).eq("user_id", userId);
          updated += 1;
        }
      } catch {}
    }
    return { ok: true, updated };
  });