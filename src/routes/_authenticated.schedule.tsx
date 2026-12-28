import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { createAppointment } from "@/lib/activities.functions";
import { SageButton, SageInput, Eyebrow, Chip } from "@/components/sage/primitives";
import { SingleSprig } from "@/components/botanical";
import { Video, MapPin, CheckCircle2, Calendar, Clock, Copy, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({ meta: [{ title: "Schedule appointment — Sage" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    date: typeof s.date === "string" ? s.date : undefined,
    slot: typeof s.slot === "string" ? s.slot : undefined,
    specialty: typeof s.specialty === "string" ? s.specialty : undefined,
    reason: typeof s.reason === "string" ? s.reason : undefined,
  }),
  component: Schedule,
});

const SPECIALTIES = [
  { value: "general_practice", label: "General Practice" },
  { value: "endocrinology", label: "Endocrinology" },
  { value: "orthopaedics", label: "Orthopaedics" },
  { value: "physiotherapy", label: "Physiotherapy" },
  { value: "cardiology", label: "Cardiology" },
];

function Schedule() {
  const create = useServerFn(createAppointment);
  const qc = useQueryClient();
  const nav = useNavigate();
  const search = Route.useSearch();
  const [specialty, setSpecialty] = useState(search.specialty ?? "general_practice");
  const [date, setDate] = useState(search.date ?? "");
  const [slot, setSlot] = useState(search.slot ?? "morning");
  const [type, setType] = useState<"video" | "in_clinic">("video");
  const [reason, setReason] = useState(search.reason ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<null | { code: string; date: string; slot: string; type: string; specialty: string }>(null);
  const [prefilled, setPrefilled] = useState(
    !!(search.date || search.slot || search.specialty || search.reason)
  );

  // One-shot: clear the search params so refresh doesn't re-prefill
  useEffect(() => {
    if (search.date || search.slot || search.specialty || search.reason) {
      nav({ to: "/schedule", search: {} as any, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    if (!date) return toast.error("Pick a date");
    setSubmitting(true);
    try {
      const row: any = await create({ data: { specialty, preferred_date: date, preferred_time_slot: slot, consultation_type: type, reason: reason || undefined } });
      await qc.invalidateQueries({ queryKey: ["appointments"] });
      await qc.invalidateQueries({ queryKey: ["activities"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      setConfirmed({ code: row.confirmation_code, date, slot, type, specialty });
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    const specialtyLabel = SPECIALTIES.find((s) => s.value === confirmed.specialty)?.label ?? confirmed.specialty;
    return (
      <div className="px-6 py-10 pb-12 space-y-8 min-h-dvh flex flex-col">
        <div className="flex-1 flex flex-col items-center text-center space-y-6">
          <div className="size-20 rounded-full bg-[var(--sage-100)] flex items-center justify-center shadow-soft animate-[pulse-soft_2s_ease-in-out_infinite]">
            <CheckCircle2 className="size-10 text-[var(--sage-500)]" strokeWidth={2} />
          </div>
          <div className="space-y-2">
            <h1 className="text-display text-dark">You're booked</h1>
            <p className="text-body text-[var(--mid)]">We'll text and email you a reminder.</p>
          </div>
          <div className="w-full rounded-[20px] bg-[var(--card-white)] border border-[var(--border)] shadow-card p-5 space-y-4 text-left">
            <div className="flex items-center justify-between">
              <Eyebrow>Confirmation</Eyebrow>
              <button
                onClick={() => { navigator.clipboard?.writeText(confirmed.code); toast.success("Code copied"); }}
                className="inline-flex items-center gap-1.5 text-small text-[var(--sage-500)] font-medium press min-h-11 px-2 -mr-2"
              >
                <Copy className="size-3.5" /> Copy
              </button>
            </div>
            <div className="font-mono text-h1 text-dark tracking-wider">{confirmed.code}</div>
            <div className="h-px bg-[var(--border)]" />
            <div className="space-y-3 text-body">
              <Row icon={<Calendar className="size-4 text-[var(--sage-500)]" />} label="Date" value={new Date(confirmed.date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })} />
              <Row icon={<Clock className="size-4 text-[var(--sage-500)]" />} label="Time" value={confirmed.slot} capitalize />
              <Row icon={confirmed.type === "video" ? <Video className="size-4 text-[var(--sage-500)]" /> : <MapPin className="size-4 text-[var(--sage-500)]" />} label={confirmed.type === "video" ? "Video consultation" : "In-clinic visit"} value={specialtyLabel} />
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <SageButton onClick={() => nav({ to: "/visits" })} className="w-full">View my visits</SageButton>
          <Link to="/home" className="block text-center text-small text-[var(--mid)] py-3 min-h-11">Back to home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-6 pb-12 space-y-6">
      <div className="flex items-center gap-2">
        <SingleSprig className="size-4 text-[var(--sage-500)]" />
        <Eyebrow>Doctor Anywhere</Eyebrow>
      </div>
      <h1 className="text-display text-dark -mt-3">Schedule appointment</h1>

      {prefilled && (
        <div className="rounded-[16px] bg-[var(--sage-100)] border border-[var(--sage-300)] px-4 py-3 flex items-start gap-2">
          <Sparkles className="size-4 text-[var(--sage-500)] mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-small text-[var(--sage-600)] font-semibold">Pre-filled from your Ramble</p>
            <p className="text-small text-[var(--mid)]">Review and tweak before confirming.</p>
          </div>
          <button onClick={() => setPrefilled(false)} aria-label="Dismiss pre-fill notice" className="text-[var(--mid)] text-small">×</button>
        </div>
      )}

      <div className="space-y-5">
        <div>
          <Eyebrow>Specialty</Eyebrow>
          <div className="mt-2 flex flex-wrap gap-2">
            {SPECIALTIES.map((s) => (
              <Chip key={s.value} selected={specialty === s.value} onClick={() => setSpecialty(s.value)}>{s.label}</Chip>
            ))}
          </div>
        </div>

        <label className="block">
          <Eyebrow>Preferred date</Eyebrow>
          <div className="mt-2">
            <SageInput type="date" value={date} onChange={(e) => setDate(e.target.value)} min={new Date().toISOString().slice(0,10)} />
          </div>
        </label>

        <div>
          <Eyebrow>Time slot</Eyebrow>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {["morning", "afternoon", "evening"].map((s) => (
              <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)} className={`py-3 rounded-[12px] border-[1.5px] capitalize text-small transition ${slot === s ? "bg-[var(--sage-100)] border-[var(--sage-500)] text-[var(--sage-500)] font-medium" : "bg-[var(--card-white)] border-[var(--border)] text-[var(--mid)]"}`}>{s}</button>
            ))}
          </div>
        </div>

        <div>
          <Eyebrow>Consultation type</Eyebrow>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[{ v: "video", l: "Video", I: Video }, { v: "in_clinic", l: "In-clinic", I: MapPin }].map(({ v, l, I }) => (
              <button key={v} type="button" aria-pressed={type === v} onClick={() => setType(v as any)} className={`py-3 rounded-[12px] border-[1.5px] text-small inline-flex items-center justify-center gap-2 transition ${type === v ? "bg-[var(--sage-100)] border-[var(--sage-500)] text-[var(--sage-500)] font-medium" : "bg-[var(--card-white)] border-[var(--border)] text-[var(--mid)]"}`}><I aria-hidden className="size-4" /> {l}</button>
            ))}
          </div>
        </div>

        <label className="block">
          <Eyebrow>Reason for visit</Eyebrow>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Optional"
            className="mt-2 w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3 text-body text-dark placeholder:text-[var(--light)] focus:outline-none focus:border-[var(--sage-500)] focus:ring-[3px] focus:ring-[var(--sage-500)]/15 transition"
          />
        </label>
      </div>

      <SageButton onClick={submit} disabled={submitting} className="w-full">
        {submitting ? "Confirming…" : "Confirm booking"}
      </SageButton>
    </div>
  );
}

function Row({ icon, label, value, capitalize }: { icon: React.ReactNode; label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="flex items-center gap-3 text-dark">
      <div className="size-8 rounded-full bg-[var(--sage-100)] flex items-center justify-center">{icon}</div>
      <div>
        <div className="text-small text-[var(--mid)]">{label}</div>
        <div className={`font-medium ${capitalize ? "capitalize" : ""}`}>{value}</div>
      </div>
    </div>
  );
}
