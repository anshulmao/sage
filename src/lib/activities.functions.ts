import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listActivities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("activities")
      .select("*")
      .eq("user_id", context.userId)
      .order("logged_at", { ascending: false })
      .limit(200);
    return data ?? [];
  });

export const listAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("appointments")
      .select("*")
      .eq("user_id", context.userId)
      .order("preferred_date", { ascending: true });
    return data ?? [];
  });

export const listVisits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("visits")
      .select("*")
      .eq("user_id", context.userId)
      .order("visited_at", { ascending: false });
    return data ?? [];
  });

export const createAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: any) =>
    z.object({
      specialty: z.string().min(1).max(80),
      doctor_name: z.string().max(120).optional(),
      preferred_date: z.string(),
      preferred_time_slot: z.string().max(40),
      reason: z.string().max(500).optional(),
      consultation_type: z.enum(["video", "in_clinic"]),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const code = `DA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const { data: row, error } = await context.supabase
      .from("appointments")
      .insert({
        user_id: context.userId,
        ...data,
        doctor_name: data.doctor_name ?? null,
        reason: data.reason ?? null,
        confirmation_code: code,
        status: "confirmed",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await context.supabase.from("activities").insert({
      user_id: context.userId,
      activity_type: "appointment",
      title: `Appointment: ${data.specialty}`,
      summary: `${data.preferred_date} · ${data.preferred_time_slot} · ${data.consultation_type === "video" ? "Video" : "In-clinic"}`,
      linked_id: row.id,
      metadata: { code },
    });
    return row;
  });
