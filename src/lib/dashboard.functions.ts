import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAIText } from "@/lib/ai.server";

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: profile }, { data: conditions }, { data: medications }, { data: checkIns }, { data: appts }, { data: insights }, { data: visits }] =
      await Promise.all([
        supabase.from("patient_profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("conditions").select("*").eq("user_id", userId).eq("status", "active"),
        supabase.from("medications").select("*").eq("user_id", userId).eq("is_active", true),
        supabase.from("check_ins").select("*").eq("user_id", userId).order("logged_at", { ascending: false }).limit(30),
        supabase.from("appointments").select("*").eq("user_id", userId).gte("preferred_date", new Date().toISOString().slice(0, 10)).order("preferred_date").limit(3),
        supabase.from("ai_insights").select("*").eq("user_id", userId).order("generated_at", { ascending: false }).limit(5),
        supabase.from("visits").select("*").eq("user_id", userId).eq("is_upcoming", false).order("visited_at", { ascending: false }).limit(10),
      ]);

    let brief = "";
    try {
      brief = await callAIText([
        {
          role: "system",
          content:
            "You are Sage, a warm health companion. Output a SHORT morning brief: max 3 bullet points, each starts with '• ' and is under 12 words. Mention one trend, one action, and one positive note. No markdown headers, no intro sentence, no closing.",
        },
        {
          role: "user",
          content: JSON.stringify({
            name: profile?.name,
            streak: profile?.streak_count,
            conditions: (conditions ?? []).map((c: any) => c.condition_type),
            medications: (medications ?? []).map((m: any) => `${m.name} ${m.dosage ?? ""}`),
            recent: (checkIns ?? []).slice(0, 7).map((c: any) => ({
              when: c.logged_at,
              mood: c.mood_score,
              pain: c.pain_score,
              metrics: c.condition_metrics,
            })),
            nextAppointment: appts?.[0] ?? null,
          }),
        },
      ]);
    } catch (e) {
      console.error("brief error", e);
      brief = `• Welcome back${profile?.name ? `, ${profile.name.split(" ")[0]}` : ""}\n• Log today's check-in to keep your streak\n• Small steps add up`;
    }


    return {
      profile,
      conditions: conditions ?? [],
      medications: medications ?? [],
      checkIns: checkIns ?? [],
      visits: visits ?? [],
      nextAppointment: appts?.[0] ?? null,
      appointments: appts ?? [],
      insights: insights ?? [],
      brief,
    };
  });
