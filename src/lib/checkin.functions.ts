import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAIText, callAITool } from "@/lib/ai.server";

function differenceInDays(a: Date, b: Date) {
  return Math.floor((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

async function fetchProfileContext(supabase: any, userId: string) {
  const [{ data: profile }, { data: conditions }, { data: medications }, { data: recent }] = await Promise.all([
    supabase.from("patient_profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("conditions").select("*").eq("user_id", userId).eq("status", "active"),
    supabase.from("medications").select("*").eq("user_id", userId).eq("is_active", true),
    supabase.from("check_ins").select("*").eq("user_id", userId).order("logged_at", { ascending: false }).limit(7),
  ]);
  return { profile, conditions: conditions ?? [], medications: medications ?? [], recent: recent ?? [] };
}

export const submitCheckIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    mood_score: number;
    pain_score: number;
    medications_taken: Record<string, boolean>;
    symptoms: string[];
    condition_metrics: Record<string, any>;
  }) =>
    z.object({
      mood_score: z.number().int().min(1).max(5),
      pain_score: z.number().int().min(0).max(10),
      medications_taken: z.record(z.string(), z.boolean()),
      symptoms: z.array(z.string().max(80)).max(20),
      condition_metrics: z.record(z.string(), z.any()),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // streak: compare against last check-in
    const { data: profile } = await supabase
      .from("patient_profiles")
      .select("streak_count, last_checkin_at, name")
      .eq("id", userId)
      .maybeSingle();

    const now = new Date();
    let streak = 1;
    if (profile?.last_checkin_at) {
      const last = new Date(profile.last_checkin_at);
      const days = differenceInDays(new Date(now.toDateString()), new Date(last.toDateString()));
      if (days === 0) streak = profile.streak_count || 1;
      else if (days === 1) streak = (profile.streak_count || 0) + 1;
      else streak = 1;
    }

    // AI summary (best-effort)
    const ctx = await fetchProfileContext(supabase, userId);
    let summary = "";
    try {
      summary = await callAIText([
        {
          role: "system",
          content:
            "You are Chronicle, a warm, concise health coach. In 2-3 sentences, summarize the patient's check-in today, compare with prior days if relevant, and suggest one small action. No alarmism, no medical diagnosis.",
        },
        {
          role: "user",
          content: JSON.stringify({
            today: data,
            profile: ctx.profile,
            conditions: ctx.conditions.map((c: any) => c.condition_type),
            medications: ctx.medications.map((m: any) => `${m.name} ${m.dosage ?? ""}`),
            recent: ctx.recent.slice(0, 5).map((r: any) => ({
              when: r.logged_at,
              mood: r.mood_score,
              pain: r.pain_score,
              metrics: r.condition_metrics,
            })),
          }),
        },
      ]);
    } catch (e) {
      console.error("summary failed", e);
      summary = "Check-in recorded. Keep up your streak!";
    }

    const { data: row, error } = await supabase
      .from("check_ins")
      .insert({
        user_id: userId,
        mood_score: data.mood_score,
        pain_score: data.pain_score,
        medications_taken: data.medications_taken,
        symptoms: data.symptoms,
        condition_metrics: data.condition_metrics,
        ai_summary: summary,
        streak_day: streak,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabase
      .from("patient_profiles")
      .update({ streak_count: streak, last_checkin_at: now.toISOString() })
      .eq("id", userId);

    await supabase.from("activities").insert({
      user_id: userId,
      activity_type: "check_in",
      title: `Daily Check-In · Day ${streak}`,
      summary,
      linked_id: row.id,
      metadata: { mood: data.mood_score, pain: data.pain_score },
    });

    // Best-effort refresh of condition notes based on latest activity.
    try {
      const { data: actives } = await supabase
        .from("conditions")
        .select("id, condition_type, label, diagnosis_date")
        .eq("user_id", userId)
        .eq("status", "active");
      if (actives && actives.length) {
        const { data: recent } = await supabase
          .from("check_ins")
          .select("logged_at,mood_score,pain_score,symptoms,condition_metrics,ai_summary")
          .eq("user_id", userId)
          .order("logged_at", { ascending: false })
          .limit(5);
        for (const c of actives) {
          try {
            const noteSummary = await callAIText([
              { role: "system", content: "You are Sage. In ONE short sentence (<200 chars), describe the current status of this condition based on the patient's recent check-ins. No diagnosis. Plain language." },
              { role: "user", content: JSON.stringify({ condition: c, recent }) },
            ]);
            if (noteSummary?.trim()) {
              await supabase.from("conditions").update({ notes: noteSummary.trim().slice(0, 500) }).eq("id", c.id).eq("user_id", userId);
            }
          } catch {}
        }
      }
    } catch {}

    return { id: row.id, summary, streak };
  });

export const submitVitals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { metrics: Record<string, any>; notes?: string }) =>
    z.object({
      metrics: z.record(z.string(), z.any()),
      notes: z.string().max(500).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const metrics = { ...data.metrics, _kind: "vitals" as const };
    const summary = data.notes
      ? `Vitals logged: ${data.notes}`
      : `Vitals logged (${Object.keys(data.metrics).join(", ")})`;
    const { data: row, error } = await supabase
      .from("check_ins")
      .insert({
        user_id: userId,
        mood_score: null,
        pain_score: null,
        medications_taken: {},
        symptoms: [],
        condition_metrics: metrics,
        ai_summary: summary,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("activities").insert({
      user_id: userId,
      activity_type: "vitals",
      title: "Vitals measured",
      summary,
      linked_id: row.id,
      metadata: data.metrics,
    });

    return { id: row.id, summary };
  });

export const listCheckIns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("check_ins")
      .select("*")
      .eq("user_id", userId)
      .order("logged_at", { ascending: false })
      .limit(60);
    return data ?? [];
  });

const rambleSchema = {
  type: "object",
  properties: {
    mood_score: { type: ["number", "null"], description: "1=very bad, 5=very good" },
    pain_score: { type: ["number", "null"], description: "0-10 pain scale" },
    symptoms: { type: "array", items: { type: "string" } },
    medications_taken: {
      type: "array",
      items: { type: "string" },
      description: "Names of medications the patient says they took today",
    },
    blood_sugar: { type: ["number", "null"], description: "Blood sugar reading in mmol/L if mentioned" },
    notes: { type: ["string", "null"] },
  },
  required: ["symptoms", "medications_taken"],
  additionalProperties: false,
};

export const rambleExtract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { transcript: string; mode: "check_in" | "onboarding_basic" | "onboarding_meds" }) =>
    z.object({
      transcript: z.string().min(1).max(4000),
      mode: z.enum(["check_in", "onboarding_basic", "onboarding_meds"]),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Pull the user's known medications so the model can lock onto exact names.
    let knownMedNames: string[] = [];
    if (data.mode === "check_in" || data.mode === "onboarding_meds") {
      const { data: meds } = await supabase
        .from("medications")
        .select("name")
        .eq("user_id", userId)
        .eq("is_active", true);
      knownMedNames = (meds ?? []).map((m: any) => m.name).filter(Boolean);
    }
    const knownMedsLine = knownMedNames.length
      ? `The patient's known medications (use these exact spellings whenever the spoken name plausibly matches one — speech-to-text often mangles drug names): ${knownMedNames.join(", ")}.`
      : "";

    if (data.mode === "check_in") {
      const result = await callAITool({
        name: "record_check_in",
        description: "Extract structured check-in fields from a patient's spoken description.",
        parameters: rambleSchema,
        messages: [
          { role: "system", content: `Extract structured check-in data. Use null when not mentioned. ${knownMedsLine}` },
          { role: "user", content: data.transcript },
        ],
      });
      return result ?? {};
    }
    if (data.mode === "onboarding_basic") {
      const today = new Date().toISOString().slice(0, 10);
      const result = await callAITool({
        name: "record_basics",
        description: "Extract patient basic info from speech.",
        parameters: {
          type: "object",
          properties: {
            name: { type: ["string", "null"] },
            name_phrase: { type: ["string", "null"], description: "Verbatim substring from transcript where name was mentioned" },
            date_of_birth: { type: ["string", "null"], description: "ISO date YYYY-MM-DD. If only an age N is given, infer year = currentYear - N and use 01-01 of that year." },
            dob_phrase: { type: ["string", "null"], description: "Verbatim substring from transcript that mentioned the DOB or age" },
            sex: { type: ["string", "null"], enum: ["male", "female", "other", null] },
            sex_phrase: { type: ["string", "null"], description: "Verbatim substring from transcript where sex was mentioned" },
            height_cm: { type: ["number", "null"], description: "Height in centimeters. Convert from feet/inches if needed (1 ft = 30.48 cm, 1 in = 2.54 cm)." },
            height_phrase: { type: ["string", "null"], description: "Verbatim substring mentioning height" },
            weight_kg: { type: ["number", "null"], description: "Weight in kilograms. Convert from pounds if needed (1 lb = 0.4536 kg)." },
            weight_phrase: { type: ["string", "null"], description: "Verbatim substring mentioning weight" },
            blood_type: { type: ["string", "null"], enum: ["A+","A-","B+","B-","O+","O-","AB+","AB-", null], description: "Blood type if mentioned" },
            blood_type_phrase: { type: ["string", "null"], description: "Verbatim substring mentioning blood type" },
            baseline_systolic: { type: ["number", "null"], description: "Systolic blood pressure (top number, mmHg)" },
            baseline_diastolic: { type: ["number", "null"], description: "Diastolic blood pressure (bottom number, mmHg)" },
            bp_phrase: { type: ["string", "null"], description: "Verbatim substring mentioning blood pressure" },
            baseline_glucose: { type: ["number", "null"], description: "Baseline blood glucose in mmol/L. If given in mg/dL, divide by 18." },
            glucose_phrase: { type: ["string", "null"], description: "Verbatim substring mentioning blood glucose / sugar" },
          },
          required: [],
          additionalProperties: false,
        },
        messages: [
          { role: "system", content: `Extract any of the following if mentioned: name, date of birth (or infer from age), biological sex, height (cm), weight (kg), blood type, baseline blood pressure (systolic/diastolic in mmHg), baseline blood glucose (mmol/L). Convert imperial units to metric and mg/dL glucose to mmol/L (divide by 18). For each extracted value, also return the verbatim phrase from the transcript that supports it. Use null for anything not mentioned. Today is ${today}.` },
          { role: "user", content: data.transcript },
        ],
      });
      return result ?? {};
    }
    // meds
    const result = await callAITool({
      name: "record_meds",
      description: "Extract a list of medications from speech.",
      parameters: {
        type: "object",
        properties: {
          medications: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                dosage: { type: ["string", "null"] },
                frequency: { type: ["string", "null"] },
                phrase: { type: ["string", "null"], description: "Verbatim substring from transcript mentioning this medication" },
              },
              required: ["name"],
              additionalProperties: false,
            },
          },
        },
        required: ["medications"],
        additionalProperties: false,
      },
      messages: [
        { role: "system", content: `Extract every medication the patient mentions, with dosage and frequency if provided. Also return the verbatim phrase from the transcript for each one. ${knownMedsLine}` },
        { role: "user", content: data.transcript },
      ],
    });
    return result ?? { medications: [] };
  });
