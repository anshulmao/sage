import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(80);
    return data ?? [];
  });

export const createNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    kind: string;
    title: string;
    body?: string;
    severity?: "info" | "warning" | "alert" | "success";
    action_route?: string;
    action_label?: string;
    related_id?: string;
  }) =>
    z.object({
      kind: z.string().min(1).max(40),
      title: z.string().min(1).max(160),
      body: z.string().max(600).optional(),
      severity: z.enum(["info", "warning", "alert", "success"]).optional(),
      action_route: z.string().max(120).optional(),
      action_label: z.string().max(40).optional(),
      related_id: z.string().uuid().optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // De-dupe: skip if identical kind+title in last 4h
    const since = new Date(Date.now() - 4 * 3600_000).toISOString();
    const { data: existing } = await supabase
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("kind", data.kind)
      .eq("title", data.title)
      .gte("created_at", since)
      .limit(1);
    if (existing && existing.length > 0) return existing[0];

    const { data: row, error } = await supabase
      .from("notifications")
      .insert({
        user_id: userId,
        kind: data.kind,
        title: data.title,
        body: data.body ?? null,
        severity: data.severity ?? "info",
        action_route: data.action_route ?? null,
        action_label: data.action_label ?? null,
        related_id: data.related_id ?? null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    // Mirror to activities so it shows in History too
    await supabase.from("activities").insert({
      user_id: userId,
      activity_type: "notification",
      title: data.title,
      summary: data.body ?? null,
      linked_id: row.id,
      metadata: { kind: data.kind, severity: data.severity ?? "info" },
    });

    return row;
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", context.userId)
      .eq("is_read", false);
    return { ok: true };
  });
