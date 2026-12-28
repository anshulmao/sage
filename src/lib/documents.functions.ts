import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAITool } from "@/lib/ai.server";

export const listDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("documents")
      .select("*")
      .eq("user_id", context.userId)
      .order("uploaded_at", { ascending: false });
    return data ?? [];
  });

export const analyzeDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { label: string; description: string; category?: string; file_path: string; file_type?: string }) =>
    z.object({
      label: z.string().min(1).max(160),
      description: z.string().min(1).max(4000),
      category: z.string().max(40).optional(),
      file_path: z.string().min(1).max(400),
      file_type: z.string().max(80).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: conditions } = await supabase.from("conditions").select("condition_type").eq("user_id", userId);
    const result: any = await callAITool({
      name: "analyze_health_document",
      description: "Analyze a patient health document description and produce a plain-language summary, key findings, and 3-5 actionable steps.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Plain-language 2-3 sentence summary." },
          findings: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                value: { type: "string" },
                normal_range: { type: ["string", "null"] },
                status: { type: "string", enum: ["normal", "borderline", "abnormal", "unknown"] },
              },
              required: ["name", "value", "status"],
              additionalProperties: false,
            },
          },
          actionable_steps: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 6 },
        },
        required: ["summary", "findings", "actionable_steps"],
        additionalProperties: false,
      },
      messages: [
        { role: "system", content: `You analyze health documents. Patient conditions: ${(conditions ?? []).map((c: any) => c.condition_type).join(", ") || "none"}. Be specific, non-alarmist.` },
        { role: "user", content: `Document label: ${data.label}\n\nDescription / contents:\n${data.description}` },
      ],
    });

    const { data: row, error } = await supabase
      .from("documents")
      .insert({
        user_id: userId,
        file_path: data.file_path,
        file_type: data.file_type ?? null,
        document_label: data.label,
        category: data.category ?? "other",
        ai_summary: result?.summary ?? null,
        extracted_findings: result?.findings ?? {},
        actionable_steps: result?.actionable_steps ?? [],
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("activities").insert({
      user_id: userId,
      activity_type: "document",
      title: `Uploaded: ${data.label}`,
      summary: result?.summary ?? null,
      linked_id: row.id,
    });
    return row;
  });

export const recordVisit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { doctor_name?: string; specialty?: string; transcript: string }) =>
    z.object({
      doctor_name: z.string().max(160).optional(),
      specialty: z.string().max(80).optional(),
      transcript: z.string().min(1).max(20000),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const extracted: any = await callAITool({
      name: "extract_visit",
      description: "Extract structured data from a doctor visit transcript.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string" },
          diagnoses: { type: "array", items: { type: "string" } },
          medication_changes: { type: "array", items: { type: "string" } },
          follow_up: { type: ["string", "null"], description: "Follow-up date or instructions" },
          action_items: { type: "array", items: { type: "string" } },
        },
        required: ["summary", "diagnoses", "medication_changes", "action_items"],
        additionalProperties: false,
      },
      messages: [
        { role: "system", content: "Extract clinical structure from a visit transcript." },
        { role: "user", content: data.transcript },
      ],
    });

    const { data: row, error } = await supabase
      .from("visits")
      .insert({
        user_id: userId,
        doctor_name: data.doctor_name ?? null,
        specialty: data.specialty ?? null,
        transcript: data.transcript,
        extracted_data: extracted ?? {},
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("activities").insert({
      user_id: userId,
      activity_type: "visit",
      title: `Visit: ${data.doctor_name ?? data.specialty ?? "Doctor"}`,
      summary: extracted?.summary ?? null,
      linked_id: row.id,
    });
    return { id: row.id, extracted };
  });
