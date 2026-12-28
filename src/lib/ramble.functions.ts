import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAITool, callAIText } from "@/lib/ai.server";

// ---------- Interpret ramble transcript ----------

const ACTION_SCHEMA = {
  type: "object",
  properties: {
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "schedule_appointment",
              "log_visit",
              "add_medication",
              "add_condition",
              "update_condition",
              "log_checkin",
              "ask",
            ],
          },
          // Universal optional fields the model may populate
          summary: { type: "string", description: "One short human-readable summary of the action" },
          specialty: { type: "string" },
          date: { type: "string", description: "ISO date YYYY-MM-DD" },
          time_slot: { type: "string", enum: ["morning", "afternoon", "evening"] },
          consultation_type: { type: "string", enum: ["video", "in_clinic"] },
          reason: { type: "string" },
          doctor_name: { type: "string" },
          transcript: { type: "string", description: "Cleaned visit transcript or notes" },
          condition_label: { type: "string", description: "Human label of related condition" },
          condition_type: { type: "string", description: "Slug, e.g. acl_tear, hypertension, diabetes_t2, fracture, asthma, other" },
          diagnosis_date: { type: "string" },
          notes: { type: "string" },
          status: { type: "string", enum: ["active", "monitoring", "resolved"] },
          medication_name: { type: "string" },
          dosage: { type: "string" },
          frequency: { type: "string" },
          times_per_day: { type: "number" },
          duration_days: { type: "number" },
          mood: { type: "number" },
          pain: { type: "number" },
          symptoms: { type: "array", items: { type: "string" } },
          question: { type: "string" },
        },
        required: ["type", "summary"],
      },
    },
    reply: { type: "string", description: "A brief one-sentence Sage acknowledgement of what was understood." },
  },
  required: ["actions", "reply"],
} as const;

export type RambleAction = {
  type:
    | "schedule_appointment"
    | "log_visit"
    | "add_medication"
    | "add_condition"
    | "update_condition"
    | "log_checkin"
    | "ask";
  summary: string;
  specialty?: string;
  date?: string;
  time_slot?: "morning" | "afternoon" | "evening";
  consultation_type?: "video" | "in_clinic";
  reason?: string;
  doctor_name?: string;
  transcript?: string;
  condition_label?: string;
  condition_type?: string;
  diagnosis_date?: string;
  notes?: string;
  status?: "active" | "monitoring" | "resolved";
  medication_name?: string;
  dosage?: string;
  frequency?: string;
  times_per_day?: number;
  duration_days?: number;
  mood?: number;
  pain?: number;
  symptoms?: string[];
  question?: string;
};

export const interpretRamble = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { transcript: string }) =>
    z.object({ transcript: z.string().min(1).max(8000) }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: conditions }, { data: meds }] = await Promise.all([
      supabase.from("conditions").select("id,label,condition_type,status").eq("user_id", userId),
      supabase.from("medications").select("id,name").eq("user_id", userId).eq("is_active", true),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const system = `You are Sage, a health companion. The user just rambled into a voice recorder. Extract one or more concrete actions to take. Return STRUCTURED actions using the tool. Be conservative: only extract what's clearly stated. If they describe a recent doctor visit, emit log_visit AND (if a diagnosis/condition/med is mentioned) the corresponding add_condition / add_medication / update_condition actions. If they want to book something, use schedule_appointment. If unclear, emit a single "ask" action.

Today is ${today}.
Known conditions: ${(conditions ?? []).map((c) => `${c.label ?? c.condition_type} [${c.id}]`).join(", ") || "(none)"}
Active medications: ${(meds ?? []).map((m) => m.name).join(", ") || "(none)"}

Guidance:
- For log_visit: include doctor_name, specialty, date (default to today), transcript (cleaned), and condition_label if relevant.
- For add_medication: include medication_name, dosage, times_per_day (1-6), duration_days if mentioned.
- For add_condition: include condition_type (slug like acl_tear, hypertension, diabetes_t2, fracture, asthma, other), label (human readable), diagnosis_date, notes.
- For update_condition: include condition_label matching an existing condition, plus notes/status/doctor_name.
- Each action's "summary" must be a short user-facing sentence.
`;
    const result = await callAITool<{ actions: RambleAction[]; reply: string }>({
      messages: [
        { role: "system", content: system },
        { role: "user", content: data.transcript },
      ],
      name: "propose_actions",
      description: "Propose concrete health-tracking actions from a voice ramble",
      parameters: ACTION_SCHEMA as any,
    });
    return result ?? { actions: [], reply: "I didn't quite catch that — try again?" };
  });

// ---------- Apply confirmed actions ----------

const APPLY_SCHEMA = z.object({
  actions: z.array(z.record(z.any())).max(20),
});

export const applyRambleActions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { actions: RambleAction[] }) => APPLY_SCHEMA.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const results: { type: string; ok: boolean; id?: string; error?: string }[] = [];

    async function findConditionId(label?: string): Promise<string | null> {
      if (!label) return null;
      const { data: rows } = await supabase
        .from("conditions")
        .select("id,label,condition_type")
        .eq("user_id", userId);
      const norm = label.toLowerCase();
      const hit = (rows ?? []).find(
        (r) => (r.label ?? "").toLowerCase().includes(norm) || (r.condition_type ?? "").toLowerCase().includes(norm)
      );
      return hit?.id ?? null;
    }

    for (const a of data.actions as RambleAction[]) {
      try {
        if (a.type === "schedule_appointment") {
          const code = `DA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
          const { data: row, error } = await supabase
            .from("appointments")
            .insert({
              user_id: userId,
              specialty: a.specialty ?? "general_practice",
              preferred_date: a.date ?? new Date().toISOString().slice(0, 10),
              preferred_time_slot: a.time_slot ?? "morning",
              consultation_type: a.consultation_type ?? "video",
              reason: a.reason ?? null,
              doctor_name: a.doctor_name ?? null,
              confirmation_code: code,
              status: "confirmed",
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          await supabase.from("activities").insert({
            user_id: userId,
            activity_type: "appointment",
            title: `Appointment: ${a.specialty ?? "general"}`,
            summary: `${a.date ?? "today"} · ${a.time_slot ?? "morning"}`,
            linked_id: row.id,
            metadata: { code },
          });
          results.push({ type: a.type, ok: true, id: row.id });
        } else if (a.type === "log_visit") {
          const conditionId = await findConditionId(a.condition_label);
          const { data: row, error } = await supabase
            .from("visits")
            .insert({
              user_id: userId,
              doctor_name: a.doctor_name ?? null,
              specialty: a.specialty ?? null,
              visited_at: a.date ? new Date(a.date).toISOString() : new Date().toISOString(),
              transcript: a.transcript ?? a.summary,
              is_upcoming: false,
              condition_id: conditionId,
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          await supabase.from("activities").insert({
            user_id: userId,
            activity_type: "visit",
            title: a.doctor_name ? `Visit with ${a.doctor_name}` : "Visit logged",
            summary: a.summary,
            linked_id: row.id,
            metadata: {},
          });
          if (conditionId && (a.transcript || a.summary)) {
            try {
              const sum = await callAIText([
                { role: "system", content: "Summarize what this visit means for this condition in ONE short sentence. No diagnosis." },
                { role: "user", content: (a.transcript ?? a.summary).slice(0, 2000) },
              ]);
              if (sum) await supabase.from("conditions").update({ notes: sum.slice(0, 500) }).eq("id", conditionId).eq("user_id", userId);
              await supabase.from("condition_milestones").insert({
                user_id: userId,
                condition_id: conditionId,
                occurred_at: (a.date ?? new Date().toISOString()).slice(0, 10),
                title: a.doctor_name ? `Visit · ${a.doctor_name}` : "Visit logged",
                notes: (a.transcript ?? a.summary).slice(0, 500),
              });
            } catch {}
          }
          results.push({ type: a.type, ok: true, id: row.id });
        } else if (a.type === "add_medication") {
          if (!a.medication_name) throw new Error("missing name");
          const tpd = a.times_per_day ?? 1;
          const { data: row, error } = await supabase
            .from("medications")
            .insert({
              user_id: userId,
              name: a.medication_name,
              dosage: a.dosage ?? null,
              frequency: a.frequency ?? `${tpd}x daily`,
              times_of_day: [],
              duration_days: a.duration_days ?? null,
              source: "ramble",
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          results.push({ type: a.type, ok: true, id: row.id });
        } else if (a.type === "add_condition") {
          if (!a.condition_type) throw new Error("missing condition_type");
          const { data: row, error } = await supabase
            .from("conditions")
            .insert({
              user_id: userId,
              condition_type: a.condition_type,
              label: a.condition_label ?? null,
              diagnosis_date: a.diagnosis_date ?? null,
              notes: a.notes ?? null,
              source: "ramble",
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          results.push({ type: a.type, ok: true, id: row.id });
        } else if (a.type === "update_condition") {
          const id = await findConditionId(a.condition_label);
          if (!id) throw new Error("condition not found");
          const patch: { notes?: string; status?: string; diagnosis_date?: string } = {};
          if (a.notes) patch.notes = a.notes;
          if (a.status) patch.status = a.status;
          if (a.diagnosis_date) patch.diagnosis_date = a.diagnosis_date;
          if (Object.keys(patch).length) {
            await supabase.from("conditions").update(patch).eq("id", id).eq("user_id", userId);
          }
          if (a.doctor_name) {
            await supabase.from("visits").insert({
              user_id: userId,
              condition_id: id,
              doctor_name: a.doctor_name,
              specialty: a.specialty ?? null,
              visited_at: new Date().toISOString(),
              is_upcoming: false,
            });
          }
          results.push({ type: a.type, ok: true, id });
        } else if (a.type === "log_checkin") {
          const { data: row, error } = await supabase
            .from("check_ins")
            .insert({
              user_id: userId,
              mood_score: a.mood ?? null,
              pain_score: a.pain ?? null,
              symptoms: a.symptoms ?? [],
              ai_summary: a.summary,
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          results.push({ type: a.type, ok: true, id: row.id });
        } else {
          // ask / unknown — nothing to apply
          results.push({ type: a.type, ok: true });
        }
      } catch (e: any) {
        results.push({ type: a.type, ok: false, error: e?.message ?? "failed" });
      }
    }
    return { results };
  });