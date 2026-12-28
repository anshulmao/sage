import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: profile }, { data: conditions }, { data: medications }] = await Promise.all([
      supabase.from("patient_profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("conditions").select("*").eq("user_id", userId).order("created_at"),
      supabase.from("medications").select("*").eq("user_id", userId).eq("is_active", true).order("created_at"),
    ]);
    return {
      profile: profile ?? null,
      conditions: conditions ?? [],
      medications: medications ?? [],
    };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    name?: string;
    date_of_birth?: string;
    sex?: string;
    onboarded?: boolean;
    height_cm?: number;
    weight_kg?: number;
    baseline_systolic?: number;
    baseline_diastolic?: number;
    baseline_glucose?: number;
    blood_type?: string;
    sage_system_prompt?: string;
  }) =>
    z.object({
      name: z.string().min(1).max(120).optional(),
      date_of_birth: z.string().optional(),
      sex: z.string().max(40).optional(),
      onboarded: z.boolean().optional(),
      height_cm: z.number().min(40).max(260).optional(),
      weight_kg: z.number().min(2).max(400).optional(),
      baseline_systolic: z.number().int().min(60).max(260).optional(),
      baseline_diastolic: z.number().int().min(30).max(160).optional(),
      baseline_glucose: z.number().min(0.1).max(40).optional(),
      blood_type: z.string().max(6).optional(),
      sage_system_prompt: z.string().max(2000).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("patient_profiles")
      .upsert({ id: userId, ...data }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const addCondition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { condition_type: string; label?: string }) =>
    z.object({
      condition_type: z.string().min(1).max(80),
      label: z.string().max(120).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("conditions")
      .insert({ user_id: userId, condition_type: data.condition_type, label: data.label ?? null })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const removeCondition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("conditions").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

export const addMedication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name: string; dosage?: string; frequency?: string; times_of_day?: string[]; duration_days?: number | null }) =>
    z.object({
      name: z.string().min(1).max(120),
      dosage: z.string().max(80).optional(),
      frequency: z.string().max(80).optional(),
      times_of_day: z.array(z.string().max(30)).max(8).optional(),
      duration_days: z.number().int().min(1).max(3650).nullable().optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("medications")
      .insert({
        user_id: userId,
        name: data.name,
        dosage: data.dosage ?? null,
        frequency: data.frequency ?? null,
        times_of_day: data.times_of_day ?? [],
        duration_days: data.duration_days ?? null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const removeMedication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("medications").update({ is_active: false }).eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });
