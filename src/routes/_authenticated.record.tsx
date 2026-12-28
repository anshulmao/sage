import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { recordVisit } from "@/lib/documents.functions";
import { RambleButton } from "@/components/sage/RambleButton";
import { SageButton, SageInput, SageCard, TintedCard, Eyebrow } from "@/components/sage/primitives";
import { SingleSprig } from "@/components/botanical";

export const Route = createFileRoute("/_authenticated/record")({
  head: () => ({ meta: [{ title: "Record visit — Sage" }] }),
  component: Record,
});

function Record() {
  const save = useServerFn(recordVisit);
  const qc = useQueryClient();
  const nav = useNavigate();
  const [doctor, setDoctor] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [transcript, setTranscript] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function submit() {
    if (!transcript.trim()) return toast.error("Need a transcript to extract.");
    setSaving(true);
    try {
      const r = await save({ data: { doctor_name: doctor || undefined, specialty: specialty || undefined, transcript } });
      await qc.invalidateQueries({ queryKey: ["visits"] });
      await qc.invalidateQueries({ queryKey: ["activities"] });
      setResult(r.extracted);
    } catch (e: any) {
      toast.error(e.message ?? "Failed");
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    return (
      <div className="px-6 py-6 pb-12 space-y-5">
        <h1 className="text-display text-dark">Visit saved</h1>
        <TintedCard tint="sage" className="space-y-4">
          {result.summary && <p className="text-body text-dark">{result.summary}</p>}
          {result.diagnoses?.length > 0 && (
            <div>
              <Eyebrow>Findings</Eyebrow>
              <ul className="list-disc pl-5 text-small text-dark mt-1">
                {result.diagnoses.map((d: string, i: number) => <li key={i}>{d}</li>)}
              </ul>
            </div>
          )}
          {result.medication_changes?.length > 0 && (
            <div>
              <Eyebrow>Medication changes</Eyebrow>
              <ul className="list-disc pl-5 text-small text-dark mt-1">
                {result.medication_changes.map((d: string, i: number) => <li key={i}>{d}</li>)}
              </ul>
            </div>
          )}
          {result.follow_up && (
            <div>
              <Eyebrow>Follow-up</Eyebrow>
              <p className="text-small text-dark mt-1">{result.follow_up}</p>
            </div>
          )}
          {result.action_items?.length > 0 && (
            <div>
              <Eyebrow>Action items</Eyebrow>
              <ul className="list-disc pl-5 text-small text-dark mt-1">
                {result.action_items.map((d: string, i: number) => <li key={i}>{d}</li>)}
              </ul>
            </div>
          )}
        </TintedCard>
        <SageButton onClick={() => nav({ to: "/visits" })} className="w-full">View My Visits →</SageButton>
      </div>
    );
  }

  return (
    <div className="px-6 py-6 pb-12 space-y-5">
      <div className="flex items-center gap-2">
        <SingleSprig className="size-4 text-[var(--sage-500)]" />
        <Eyebrow>AI Scribe</Eyebrow>
      </div>
      <h1 className="text-display text-dark -mt-3">Record a doctor visit</h1>
      <p className="text-body text-[var(--mid)]">Speak or paste the consultation. Sage extracts diagnoses, medication changes and follow-ups.</p>

      <SageInput value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Doctor name (optional)" />
      <SageInput value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Specialty (optional)" />

      <SageCard className="!bg-[var(--sage-100)] !border-[var(--sage-300)]">
        <RambleButton
          onTranscript={(t) => setTranscript((prev) => (prev ? prev + " " : "") + t)}
          size="lg"
          label="Hold to record visit"
        />
      </SageCard>

      <textarea
        value={transcript}
        onChange={(e) => setTranscript(e.target.value)}
        rows={10}
        placeholder="Transcript will appear here. You can also paste or type."
        className="w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3 text-body text-dark placeholder:text-[var(--light)] focus:outline-none focus:border-[var(--sage-500)] focus:ring-[3px] focus:ring-[var(--sage-500)]/15 transition"
      />

      <SageButton onClick={submit} disabled={saving} className="w-full">
        {saving ? "Extracting…" : "Process & save visit"}
      </SageButton>
    </div>
  );
}
