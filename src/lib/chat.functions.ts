import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAI, type AIMessage } from "@/lib/ai.server";

const MsgSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

type PendingAction =
  | { kind: "schedule_appointment"; payload: { specialty: string; preferred_date: string; preferred_time_slot: string; reason?: string; consultation_type?: string }; summary: string }
  | { kind: "log_visit"; payload: { doctor_name?: string; specialty?: string; visited_at: string; notes?: string }; summary: string }
  | { kind: "log_condition"; payload: { condition_type: string; label?: string; diagnosis_date?: string; notes?: string; status?: string }; summary: string };

async function loadContext(supabase: any, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const [profile, conditions, medications, checkIns, upcomingAppts, pastAppts, visits, documents, insights] = await Promise.all([
    supabase.from("patient_profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("conditions").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("medications").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("check_ins").select("*").eq("user_id", userId).order("logged_at", { ascending: false }).limit(30),
    supabase.from("appointments").select("*").eq("user_id", userId).gte("preferred_date", today).order("preferred_date").limit(10),
    supabase.from("appointments").select("*").eq("user_id", userId).lt("preferred_date", today).order("preferred_date", { ascending: false }).limit(5),
    supabase.from("visits").select("*").eq("user_id", userId).order("visited_at", { ascending: false }).limit(10),
    supabase.from("documents").select("id,document_label,category,ai_summary,uploaded_at").eq("user_id", userId).order("uploaded_at", { ascending: false }).limit(10),
    supabase.from("ai_insights").select("*").eq("user_id", userId).eq("is_read", false).order("generated_at", { ascending: false }).limit(10),
  ]);
  return {
    profile: profile.data,
    conditions: conditions.data ?? [],
    medications: medications.data ?? [],
    checkIns: checkIns.data ?? [],
    upcomingAppts: upcomingAppts.data ?? [],
    pastAppts: pastAppts.data ?? [],
    visits: visits.data ?? [],
    documents: documents.data ?? [],
    insights: insights.data ?? [],
  };
}

function buildSystemPrompt(ctx: Awaited<ReturnType<typeof loadContext>>) {
  const p = ctx.profile;
  const userInstruction = p?.sage_system_prompt
    ? `\n=== USER INSTRUCTION FOR YOUR REPLIES ===\n${p.sage_system_prompt}\n`
    : "";
  return `You are Sage, a warm, careful AI health companion. Use ONLY the patient data below — never invent facts.${userInstruction}

=== PATIENT ===
Name: ${p?.name ?? "Unknown"} | Sex: ${p?.sex ?? "?"} | DOB: ${p?.date_of_birth ?? "?"}
Baselines: BP ${p?.baseline_systolic ?? "?"}/${p?.baseline_diastolic ?? "?"}, glucose ${p?.baseline_glucose ?? "?"}, blood type ${p?.blood_type ?? "?"}
Streak: ${p?.streak_count ?? 0} days | Last check-in: ${p?.last_checkin_at ?? "never"}

=== CONDITIONS (all, newest first) ===
${ctx.conditions.length ? ctx.conditions.map((c: any) => `- [${c.status}] ${c.condition_type}${c.label ? ` (${c.label})` : ""}${c.diagnosis_date ? ` dx ${c.diagnosis_date}` : ""}${c.notes ? ` — ${c.notes}` : ""}`).join("\n") : "none"}

=== MEDICATIONS ===
${ctx.medications.length ? ctx.medications.map((m: any) => `- ${m.is_active ? "" : "[inactive] "}${m.name} ${m.dosage ?? ""} ${m.frequency ?? ""}`).join("\n") : "none"}

=== UPCOMING APPOINTMENTS ===
${ctx.upcomingAppts.length ? ctx.upcomingAppts.map((a: any) => `- ${a.preferred_date} ${a.preferred_time_slot} ${a.specialty}${a.doctor_name ? ` w/ ${a.doctor_name}` : ""} (${a.status})`).join("\n") : "none"}

=== PAST APPOINTMENTS ===
${ctx.pastAppts.length ? ctx.pastAppts.map((a: any) => `- ${a.preferred_date} ${a.specialty}${a.doctor_name ? ` w/ ${a.doctor_name}` : ""}`).join("\n") : "none"}

=== VISITS (logged) ===
${ctx.visits.length ? ctx.visits.map((v: any) => `- ${v.visited_at?.slice(0,10)} ${v.specialty ?? ""}${v.doctor_name ? ` w/ ${v.doctor_name}` : ""}${v.transcript ? ` — ${v.transcript.slice(0,200)}` : ""}`).join("\n") : "none"}

=== DOCUMENTS ===
${ctx.documents.length ? ctx.documents.map((d: any) => `- [${d.category}] ${d.document_label ?? "Untitled"}${d.ai_summary ? `: ${d.ai_summary.slice(0,200)}` : ""}`).join("\n") : "none"}

=== RECENT CHECK-INS (last ${ctx.checkIns.length}) ===
${ctx.checkIns.length ? ctx.checkIns.slice(0, 10).map((c: any) => `- ${c.logged_at?.slice(0,10)}: mood ${c.mood_score ?? "-"}, pain ${c.pain_score ?? "-"}${c.symptoms?.length ? `, symptoms: ${c.symptoms.join(", ")}` : ""}${c.ai_summary ? ` — ${c.ai_summary.slice(0,150)}` : ""}`).join("\n") : "none"}

=== ACTIVE INSIGHTS ===
${ctx.insights.length ? ctx.insights.map((i: any) => `- [${i.severity}] ${i.content}`).join("\n") : "none"}

GUIDELINES:
- Reference specific data above by name/date when relevant.
- Be conversational and concise (<150 words unless asked).
- Never diagnose. For emergencies (chest pain, severe breathlessness, fainting, suicidal thoughts) say to seek emergency care.
- You have tools to search older data and to PROPOSE actions (scheduling, logging a visit, logging a condition). Always propose — never claim to have done something. The user must approve.
- Use propose_* tools when the user asks to book/schedule/log/record/add something. Extract details from the conversation; ask follow-ups only when essential.`;
}

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_health_data",
      description: "Search the patient's full health history (visits, conditions, check-ins, documents) when the context above doesn't contain enough detail. Returns matching rows.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keyword(s) to match against notes, summaries, condition labels, symptoms" },
          kinds: { type: "array", items: { type: "string", enum: ["visits", "conditions", "check_ins", "documents"] } },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_schedule_appointment",
      description: "Propose scheduling a new appointment. Requires user approval.",
      parameters: {
        type: "object",
        properties: {
          specialty: { type: "string" },
          preferred_date: { type: "string", description: "YYYY-MM-DD" },
          preferred_time_slot: { type: "string", description: "e.g. 'morning', '2:00 PM'" },
          reason: { type: "string" },
          consultation_type: { type: "string", enum: ["video", "in_person", "phone"] },
        },
        required: ["specialty", "preferred_date", "preferred_time_slot"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_log_visit",
      description: "Propose logging a past doctor visit. Requires user approval.",
      parameters: {
        type: "object",
        properties: {
          doctor_name: { type: "string" },
          specialty: { type: "string" },
          visited_at: { type: "string", description: "ISO date or YYYY-MM-DD" },
          notes: { type: "string" },
        },
        required: ["visited_at"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_log_condition",
      description: "Propose adding a new condition / diagnosis to the patient's record. Requires user approval.",
      parameters: {
        type: "object",
        properties: {
          condition_type: { type: "string" },
          label: { type: "string" },
          diagnosis_date: { type: "string", description: "YYYY-MM-DD" },
          notes: { type: "string" },
          status: { type: "string", enum: ["active", "resolved", "monitoring"] },
        },
        required: ["condition_type"],
      },
    },
  },
];

async function runSearch(supabase: any, userId: string, query: string, kinds?: string[]) {
  const k = kinds && kinds.length ? kinds : ["visits", "conditions", "check_ins", "documents"];
  const like = `%${query}%`;
  const results: any = {};
  await Promise.all([
    k.includes("conditions") && supabase.from("conditions").select("*").eq("user_id", userId)
      .or(`condition_type.ilike.${like},label.ilike.${like},notes.ilike.${like}`).limit(10)
      .then((r: any) => { results.conditions = r.data ?? []; }),
    k.includes("visits") && supabase.from("visits").select("*").eq("user_id", userId)
      .or(`doctor_name.ilike.${like},specialty.ilike.${like},transcript.ilike.${like}`).limit(10)
      .then((r: any) => { results.visits = r.data ?? []; }),
    k.includes("check_ins") && supabase.from("check_ins").select("*").eq("user_id", userId)
      .or(`ai_summary.ilike.${like}`).limit(10)
      .then((r: any) => { results.check_ins = r.data ?? []; }),
    k.includes("documents") && supabase.from("documents").select("id,document_label,category,ai_summary,uploaded_at").eq("user_id", userId)
      .or(`document_label.ilike.${like},ai_summary.ilike.${like}`).limit(10)
      .then((r: any) => { results.documents = r.data ?? []; }),
  ].filter(Boolean));
  return results;
}

export const askChronicle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { messages: { role: "user" | "assistant"; content: string }[] }) =>
    z.object({ messages: z.array(MsgSchema).min(1).max(40) }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const ctx = await loadContext(supabase, userId);
    const system: AIMessage = { role: "system", content: buildSystemPrompt(ctx) };

    // Tool-calling loop (max 4 iterations)
    const convo: any[] = [system, ...data.messages];
    let pendingAction: PendingAction | null = null;
    let reply = "";

    for (let i = 0; i < 4; i++) {
      const resp = await callAI({ messages: convo, tools: TOOLS });
      const msg = resp.choices?.[0]?.message;
      if (!msg) break;
      const toolCalls = msg.tool_calls;

      if (!toolCalls || toolCalls.length === 0) {
        reply = msg.content ?? "";
        break;
      }

      // Push assistant message with tool_calls
      convo.push({ role: "assistant", content: msg.content ?? "", tool_calls: toolCalls });

      for (const tc of toolCalls) {
        const name = tc.function?.name;
        let args: any = {};
        try { args = JSON.parse(tc.function?.arguments ?? "{}"); } catch {}

        if (name === "search_health_data") {
          const found = await runSearch(supabase, userId, args.query ?? "", args.kinds);
          convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(found).slice(0, 6000) });
        } else if (name === "propose_schedule_appointment") {
          pendingAction = {
            kind: "schedule_appointment",
            payload: args,
            summary: `Schedule ${args.specialty} on ${args.preferred_date} (${args.preferred_time_slot})${args.reason ? ` — ${args.reason}` : ""}`,
          };
          convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ status: "proposed_to_user" }) });
        } else if (name === "propose_log_visit") {
          pendingAction = {
            kind: "log_visit",
            payload: args,
            summary: `Log visit ${args.visited_at}${args.doctor_name ? ` w/ ${args.doctor_name}` : ""}${args.specialty ? ` (${args.specialty})` : ""}`,
          };
          convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ status: "proposed_to_user" }) });
        } else if (name === "propose_log_condition") {
          pendingAction = {
            kind: "log_condition",
            payload: args,
            summary: `Add condition: ${args.condition_type}${args.label ? ` (${args.label})` : ""}${args.diagnosis_date ? `, dx ${args.diagnosis_date}` : ""}`,
          };
          convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ status: "proposed_to_user" }) });
        } else {
          convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ error: "unknown tool" }) });
        }
      }

      // After proposing, do one more loop so the model can wrap up with a reply.
      if (pendingAction) {
        const resp2 = await callAI({ messages: convo, tools: TOOLS });
        reply = resp2.choices?.[0]?.message?.content ?? `I've drafted this for you — review and approve below.`;
        break;
      }
    }

    if (!reply) reply = "Sorry, I couldn't form a response. Try rephrasing?";

    try {
      await supabase.from("activities").insert({
        user_id: userId,
        activity_type: "chat",
        title: "Asked Sage",
        summary: data.messages[data.messages.length - 1].content.slice(0, 200),
      });
    } catch {}

    return { reply, pendingAction };
  });

export const confirmSageAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; payload: any }) =>
    z.object({
      kind: z.enum(["schedule_appointment", "log_visit", "log_condition"]),
      payload: z.any(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.kind === "schedule_appointment") {
      const p = data.payload;
      const code = `SAGE-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const { error } = await supabase.from("appointments").insert({
        user_id: userId,
        specialty: p.specialty,
        preferred_date: p.preferred_date,
        preferred_time_slot: p.preferred_time_slot,
        reason: p.reason ?? null,
        consultation_type: p.consultation_type ?? "video",
        confirmation_code: code,
        status: "confirmed",
      });
      if (error) throw new Error(error.message);
      return { ok: true, message: `Appointment scheduled. Confirmation: ${code}` };
    }
    if (data.kind === "log_visit") {
      const p = data.payload;
      const { error } = await supabase.from("visits").insert({
        user_id: userId,
        doctor_name: p.doctor_name ?? null,
        specialty: p.specialty ?? null,
        visited_at: p.visited_at,
        transcript: p.notes ?? null,
      });
      if (error) throw new Error(error.message);
      return { ok: true, message: "Visit logged." };
    }
    if (data.kind === "log_condition") {
      const p = data.payload;
      const { error } = await supabase.from("conditions").insert({
        user_id: userId,
        condition_type: p.condition_type,
        label: p.label ?? null,
        diagnosis_date: p.diagnosis_date ?? null,
        notes: p.notes ?? null,
        status: p.status ?? "active",
        source: "chat",
      });
      if (error) throw new Error(error.message);
      return { ok: true, message: "Condition added to your record." };
    }
    throw new Error("Unknown action");
  });
