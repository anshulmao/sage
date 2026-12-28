import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { listDocuments, analyzeDocument } from "@/lib/documents.functions";
import { SageCard, SageButton, SageInput, Eyebrow, Chip, Skeleton } from "@/components/sage/primitives";
import { SingleSprig, CornerFrond } from "@/components/botanical";
import { FileText, Upload, ChevronDown } from "lucide-react";

export const Route = createFileRoute("/_authenticated/documents")({
  head: () => ({ meta: [{ title: "My Documents — Sage" }] }),
  component: Documents,
});

const CATEGORIES = [
  { value: "lab_report", label: "Lab report" },
  { value: "prescription", label: "Prescription" },
  { value: "imaging", label: "Imaging" },
  { value: "other", label: "Other" },
];

function Documents() {
  const { user } = useAuth();
  const fetch = useServerFn(listDocuments);
  const analyze = useServerFn(analyzeDocument);
  const qc = useQueryClient();
  const { data: docs, isLoading } = useQuery({ queryKey: ["documents"], queryFn: () => fetch() });
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("lab_report");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function submit() {
    if (!file || !label || !description || !user) return toast.error("Please fill in all fields and choose a file.");
    setUploading(true);
    try {
      const path = `${user.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file);
      if (upErr) throw upErr;
      await analyze({ data: { label, description, category, file_path: path, file_type: file.type } });
      await qc.invalidateQueries({ queryKey: ["documents"] });
      await qc.invalidateQueries({ queryKey: ["activities"] });
      toast.success("Document analyzed and saved");
      setLabel(""); setDescription(""); setFile(null);
    } catch (e: any) {
      toast.error(e.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="relative px-6 py-6 pb-12 space-y-6">
      <CornerFrond className="absolute top-2 right-2 w-[140px] text-[var(--sage-200)] opacity-35 pointer-events-none" />

      <h1 className="text-display text-dark relative">My Documents</h1>

      <SageCard className="space-y-3">
        <div className="flex items-center gap-2">
          <SingleSprig className="size-4 text-[var(--sage-500)]" />
          <Eyebrow>Upload a report</Eyebrow>
        </div>
        <SageInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Document name (e.g. HbA1c report)" />
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c.value} selected={category === c.value} onClick={() => setCategory(c.value)}>
              {c.label}
            </Chip>
          ))}
        </div>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          placeholder="Paste the readings/notes from the report (we use this to summarise)."
          className="w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3 text-body text-dark placeholder:text-[var(--light)] focus:outline-none focus:border-[var(--sage-500)] focus:ring-[3px] focus:ring-[var(--sage-500)]/15 transition"
        />
        <label className="flex items-center gap-2 text-small text-[var(--mid)] cursor-pointer">
          <Upload className="size-4 text-[var(--sage-500)]" />
          <span>{file ? file.name : "Choose PDF or image"}</span>
          <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
        </label>
        <SageButton onClick={submit} disabled={uploading} className="w-full">
          {uploading ? "Analyzing…" : "Upload & analyze"}
        </SageButton>
      </SageCard>

      <section className="space-y-3">
        {isLoading && <Skeleton className="h-24 w-full" />}
        {!isLoading && (!docs || docs.length === 0) ? (
          <p className="text-small text-[var(--mid)]">No documents yet.</p>
        ) : (
          docs?.map((d: any) => (
            <SageCard key={d.id} className="!p-0 overflow-hidden">
              <details className="group">
                <summary className="cursor-pointer p-4 flex items-center justify-between gap-3 list-none">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-[12px] bg-[var(--sage-100)] grid place-items-center shrink-0">
                      <FileText className="size-5 text-[var(--sage-500)]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-body font-medium text-dark truncate">{d.document_label}</p>
                      <p className="text-micro text-[var(--mid)] capitalize">{d.category.replace("_", " ")} · {new Date(d.uploaded_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <ChevronDown className="size-4 text-[var(--mid)] transition group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 space-y-3 text-body">
                  {d.ai_summary && <p className="text-dark">{d.ai_summary}</p>}
                  {Array.isArray(d.actionable_steps) && d.actionable_steps.length > 0 && (
                    <div>
                      <Eyebrow>Next steps</Eyebrow>
                      <ul className="list-disc pl-5 space-y-1 mt-1 text-small text-dark">
                        {d.actionable_steps.map((s: string, i: number) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              </details>
            </SageCard>
          ))
        )}
      </section>
    </div>
  );
}
