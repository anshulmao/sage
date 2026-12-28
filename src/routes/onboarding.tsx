import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { updateProfile, addCondition, addMedication, getMyProfile } from "@/lib/profile.functions";
import { rambleExtract } from "@/lib/checkin.functions";
import { RambleButton } from "@/components/sage/RambleButton";
import { SageButton, SageInput, SageCard, Chip, Eyebrow } from "@/components/sage/primitives";
import { SageWordmark } from "@/components/sage/primitives";
import { LeafCluster } from "@/components/botanical";
import { X } from "lucide-react";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const CONDITIONS = [
  { id: "type2_diabetes", label: "Type 2 Diabetes" },
  { id: "hypertension", label: "Hypertension" },
  { id: "high_cholesterol", label: "High Cholesterol" },
  { id: "post_surgery", label: "Post-Surgery Recovery" },
  { id: "asthma", label: "Asthma" },
];

function Onboarding() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [baseSys, setBaseSys] = useState("");
  const [baseDia, setBaseDia] = useState("");
  const [baseGlucose, setBaseGlucose] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [customConditions, setCustomConditions] = useState<string[]>([]);
  const [draftCondition, setDraftCondition] = useState("");
  const [meds, setMeds] = useState<{ name: string; dosage: string; timesPerDay: number; durationDays: number | null }[]>([]);
  const [draftMed, setDraftMed] = useState<{ name: string; dosage: string; timesPerDay: number; durationDays: number | null }>({ name: "", dosage: "", timesPerDay: 1, durationDays: null });
  const [rambleEcho, setRambleEcho] = useState<{ transcript: string; phrases: string[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const updateFn = useServerFn(updateProfile);
  const addCond = useServerFn(addCondition);
  const addMed = useServerFn(addMedication);
  const ramble = useServerFn(rambleExtract);
  const fetchProfile = useServerFn(getMyProfile);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    if (!session || hydrated) return;
    fetchProfile().then((d) => {
      if (d.profile?.name) setName(d.profile.name);
      if (d.profile?.date_of_birth) setDob(d.profile.date_of_birth);
      if (d.profile?.sex) setSex(d.profile.sex);
      if (d.profile?.height_cm) setHeightCm(String(d.profile.height_cm));
      if (d.profile?.weight_kg) setWeightKg(String(d.profile.weight_kg));
      if (d.profile?.blood_type) setBloodType(d.profile.blood_type);
      if (d.profile?.baseline_systolic) setBaseSys(String(d.profile.baseline_systolic));
      if (d.profile?.baseline_diastolic) setBaseDia(String(d.profile.baseline_diastolic));
      if (d.profile?.baseline_glucose) setBaseGlucose(String(d.profile.baseline_glucose));
      setHydrated(true);
    }).catch(() => setHydrated(true));
  }, [session, fetchProfile, hydrated]);

  async function next() {
    if (submitting) return;
    setSubmitting(true);
    try {
    if (step === 1) {
      if (!name || !sex) return toast.error("Please fill in your name and biological sex.");
      await updateFn({ data: {
        name,
        date_of_birth: dob || undefined,
        sex,
        height_cm: heightCm ? parseFloat(heightCm) : undefined,
        weight_kg: weightKg ? parseFloat(weightKg) : undefined,
        blood_type: bloodType || undefined,
        baseline_systolic: baseSys ? parseInt(baseSys) : undefined,
        baseline_diastolic: baseDia ? parseInt(baseDia) : undefined,
        baseline_glucose: baseGlucose ? parseFloat(baseGlucose) : undefined,
      } });
      setStep(2);
    } else if (step === 2) {
      for (const id of chosen) {
        const c = CONDITIONS.find((c) => c.id === id);
        await addCond({ data: { condition_type: id, label: c?.label } });
      }
      for (const label of customConditions) {
        const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "custom";
        await addCond({ data: { condition_type: `custom_${slug}`, label } });
      }
      setStep(3);
    } else if (step === 3) {
      for (const m of meds) {
        await addMed({ data: {
          name: m.name,
          dosage: m.dosage,
          frequency: `${m.timesPerDay}x daily`,
          times_of_day: Array.from({ length: m.timesPerDay }, (_, i) => `dose_${i + 1}`),
          duration_days: m.durationDays ?? null,
        } });
      }
      await updateFn({ data: { onboarded: true } });
      qc.setQueriesData({ queryKey: ["profile"] }, (old: any) => old ? {
        ...old,
        profile: { ...(old.profile ?? {}), onboarded: true },
      } : old);
      await qc.invalidateQueries({ queryKey: ["profile"], refetchType: "all" });
      toast.success("You're all set!");
      navigate({ to: "/home", replace: true });
    }
    } catch (err: any) {
      console.error("[onboarding] step failed", err);
      toast.error(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function onRambleBasics(t: string) {
    const r: any = await ramble({ data: { transcript: t, mode: "onboarding_basic" } });
    const phrases: string[] = [];
    if (r?.name) { setName(r.name); if (r.name_phrase) phrases.push(r.name_phrase); }
    if (r?.sex) { setSex(r.sex); if (r.sex_phrase) phrases.push(r.sex_phrase); }
    if (r?.date_of_birth) { setDob(r.date_of_birth); if (r.dob_phrase) phrases.push(r.dob_phrase); }
    if (r?.height_cm != null) { setHeightCm(String(r.height_cm)); if (r.height_phrase) phrases.push(r.height_phrase); }
    if (r?.weight_kg != null) { setWeightKg(String(r.weight_kg)); if (r.weight_phrase) phrases.push(r.weight_phrase); }
    if (r?.blood_type) { setBloodType(r.blood_type); if (r.blood_type_phrase) phrases.push(r.blood_type_phrase); }
    if (r?.baseline_systolic != null) { setBaseSys(String(r.baseline_systolic)); }
    if (r?.baseline_diastolic != null) { setBaseDia(String(r.baseline_diastolic)); }
    if ((r?.baseline_systolic != null || r?.baseline_diastolic != null) && r?.bp_phrase) phrases.push(r.bp_phrase);
    if (r?.baseline_glucose != null) { setBaseGlucose(String(r.baseline_glucose)); if (r.glucose_phrase) phrases.push(r.glucose_phrase); }
    setRambleEcho({ transcript: t, phrases });
  }
  async function onRambleMeds(t: string) {
    const r: any = await ramble({ data: { transcript: t, mode: "onboarding_meds" } });
    const phrases: string[] = [];
    if (Array.isArray(r?.medications)) {
      setMeds((prev) => [...prev, ...r.medications.map((m: any) => ({ name: m.name, dosage: m.dosage ?? "", frequency: m.frequency ?? "morning" }))]);
      r.medications.forEach((m: any) => { if (m.phrase) phrases.push(m.phrase); });
    }
    setRambleEcho({ transcript: t, phrases });
  }

  function HighlightedTranscript({ transcript, phrases }: { transcript: string; phrases: string[] }) {
    if (!transcript) return null;
    // Build regex of all phrases (escaped), case-insensitive
    const cleaned = phrases.filter(Boolean).map((p) => p.trim()).filter((p) => p.length > 1);
    if (cleaned.length === 0) {
      return <p className="text-small italic text-[var(--mid)]">"{transcript}"</p>;
    }
    const escaped = cleaned.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const splitRe = new RegExp(`(${escaped.join("|")})`, "gi");
    const matchRe = new RegExp(`^(?:${escaped.join("|")})$`, "i");
    const parts = transcript.split(splitRe);
    return (
      <p className="text-small italic text-[var(--mid)] leading-relaxed">
        "
        {parts.map((part, i) =>
          matchRe.test(part) ? (
            <mark key={i} className="bg-[var(--sage-200)] text-[var(--dark)] not-italic font-medium rounded px-1 py-0.5">{part}</mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
        "
      </p>
    );
  }

  return (
    <main className="relative min-h-dvh bg-[var(--off-white)] flex flex-col">
      <LeafCluster className="absolute top-0 right-0 w-[280px] text-[var(--sage-200)] opacity-40 pointer-events-none" />

      <div className="mx-auto max-w-lg w-full px-6 py-8 flex-1 flex flex-col relative">
        <div className="mb-6">
          <SageWordmark />
        </div>

        <div className="flex gap-1.5 mb-10">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`h-1 flex-1 rounded-full transition ${n <= step ? "bg-[var(--sage-500)]" : "bg-[var(--border)]"}`} />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Eyebrow>Step 1 of 3</Eyebrow>
                <h1 className="text-display text-dark mt-2">Let's get to know you.</h1>
              </div>
              <div className="shrink-0"><RambleButton onTranscript={onRambleBasics} size="sm" label="Ramble" /></div>
            </div>
            <div className="space-y-4">
              <label className="block">
                <Eyebrow>Full name</Eyebrow>
                <div className="mt-2"><SageInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
              </label>
              <label className="block">
                <Eyebrow>Date of birth</Eyebrow>
                <div className="mt-2"><SageInput type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
              </label>
              <div>
                <Eyebrow>Biological sex</Eyebrow>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {["male", "female", "other"].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSex(s)}
                      className={`py-3 rounded-[12px] border-[1.5px] capitalize text-small transition ${
                        sex === s
                          ? "bg-[var(--sage-100)] border-[var(--sage-500)] text-[var(--sage-500)] font-medium"
                          : "bg-[var(--card-white)] border-[var(--border)] text-[var(--mid)]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <Eyebrow>Height (cm)</Eyebrow>
                  <div className="mt-2"><SageInput type="number" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="175" /></div>
                </label>
                <label className="block">
                  <Eyebrow>Weight (kg)</Eyebrow>
                  <div className="mt-2"><SageInput type="number" inputMode="decimal" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="72" /></div>
                </label>
              </div>

              <div>
                <Eyebrow>Blood type</Eyebrow>
                <div className="mt-2 flex flex-wrap gap-2">
                  {["A+","A-","B+","B-","O+","O-","AB+","AB-"].map((bt) => (
                    <Chip key={bt} selected={bloodType === bt} onClick={() => setBloodType(bloodType === bt ? "" : bt)}>{bt}</Chip>
                  ))}
                </div>
              </div>

              <div>
                <Eyebrow>Baseline blood pressure <span className="text-[var(--mid)] normal-case">(optional)</span></Eyebrow>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <SageInput type="number" inputMode="numeric" value={baseSys} onChange={(e) => setBaseSys(e.target.value)} placeholder="Systolic 120" />
                  <SageInput type="number" inputMode="numeric" value={baseDia} onChange={(e) => setBaseDia(e.target.value)} placeholder="Diastolic 80" />
                </div>
              </div>

              <label className="block">
                <Eyebrow>Baseline blood glucose <span className="text-[var(--mid)] normal-case">(mmol/L, optional)</span></Eyebrow>
                <div className="mt-2"><SageInput type="number" step="0.1" inputMode="decimal" value={baseGlucose} onChange={(e) => setBaseGlucose(e.target.value)} placeholder="5.4" /></div>
              </label>
            </div>
            <SageCard className="!bg-[var(--sage-100)] !border-[var(--sage-300)] space-y-3">
              <RambleButton onTranscript={onRambleBasics} label="Or just speak" />
              {rambleEcho && step === 1 && (
                <HighlightedTranscript transcript={rambleEcho.transcript} phrases={rambleEcho.phrases} />
              )}
            </SageCard>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-fade-up">
            <div>
              <Eyebrow>Step 2 of 3</Eyebrow>
              <h1 className="text-display text-dark mt-2">Any conditions to track?</h1>
              <p className="text-body text-[var(--mid)] mt-2">Skip if not applicable — you can add later.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => (
                <Chip
                  key={c.id}
                  selected={chosen.includes(c.id)}
                  onClick={() => setChosen((prev) => prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id])}
                >
                  {c.label}
                </Chip>
              ))}
              {customConditions.map((label) => (
                <Chip
                  key={label}
                  selected
                  onClick={() => setCustomConditions((prev) => prev.filter((x) => x !== label))}
                >
                  {label} ×
                </Chip>
              ))}
            </div>
            <SageCard className="space-y-3">
              <Eyebrow>Add your own</Eyebrow>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = draftCondition.trim();
                  if (!v) return;
                  if (![...CONDITIONS.map((c) => c.label.toLowerCase()), ...customConditions.map((c) => c.toLowerCase())].includes(v.toLowerCase())) {
                    setCustomConditions((prev) => [...prev, v]);
                  }
                  setDraftCondition("");
                }}
                className="flex gap-2"
              >
                <SageInput
                  value={draftCondition}
                  onChange={(e) => setDraftCondition(e.target.value)}
                  placeholder="e.g. Migraine, IBS, Anxiety"
                  className="flex-1"
                />
                <SageButton type="submit" variant="secondary" disabled={!draftCondition.trim()}>
                  Add
                </SageButton>
              </form>
            </SageCard>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Eyebrow>Step 3 of 3</Eyebrow>
                <h1 className="text-display text-dark mt-2">Current medications?</h1>
                <p className="text-body text-[var(--mid)] mt-2">Add any you take regularly.</p>
              </div>
              <div className="shrink-0"><RambleButton onTranscript={onRambleMeds} size="sm" label="Ramble" /></div>
            </div>
            <div className="space-y-2">
              {meds.map((m, i) => (
                <SageCard key={i} className="flex justify-between items-center">
                  <div>
                    <p className="text-body font-medium text-dark">{m.name}</p>
                    <p className="text-micro text-[var(--mid)]">
                      {m.dosage} · {m.timesPerDay}x/day · {m.durationDays ? `${m.durationDays} days` : "ongoing"}
                    </p>
                  </div>
                  <button onClick={() => setMeds(meds.filter((_, j) => j !== i))} className="text-[var(--mid)] hover:text-[var(--alert-red)]" aria-label="Remove">
                    <X className="size-4" />
                  </button>
                </SageCard>
              ))}
            </div>
            <SageCard className="space-y-3">
              <SageInput value={draftMed.name} onChange={(e) => setDraftMed({ ...draftMed, name: e.target.value })} placeholder="Medication name" />
              <SageInput value={draftMed.dosage} onChange={(e) => setDraftMed({ ...draftMed, dosage: e.target.value })} placeholder="Dosage (e.g. 500mg)" />
              <div>
                <Eyebrow>Times per day</Eyebrow>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDraftMed({ ...draftMed, timesPerDay: Math.max(1, draftMed.timesPerDay - 1) })}
                    className="size-10 rounded-full border-[1.5px] border-[var(--border)] text-h2 grid place-items-center"
                  >−</button>
                  <span className="font-mono text-h2 text-dark w-6 text-center">{draftMed.timesPerDay}</span>
                  <button
                    type="button"
                    onClick={() => setDraftMed({ ...draftMed, timesPerDay: Math.min(6, draftMed.timesPerDay + 1) })}
                    className="size-10 rounded-full border-[1.5px] border-[var(--border)] text-h2 grid place-items-center"
                  >+</button>
                </div>
              </div>
              <div>
                <Eyebrow>Duration</Eyebrow>
                <div className="mt-2 flex items-center gap-2">
                  <SageInput
                    type="number"
                    inputMode="numeric"
                    value={draftMed.durationDays ?? ""}
                    onChange={(e) => setDraftMed({ ...draftMed, durationDays: e.target.value ? parseInt(e.target.value) : null })}
                    placeholder="Days"
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftMed({ ...draftMed, durationDays: null })}
                    className={`rounded-full px-3 py-2 text-[13px] border transition whitespace-nowrap ${draftMed.durationDays === null ? "bg-[var(--sage-100)] border-[var(--sage-500)] text-[var(--sage-500)] font-medium" : "bg-[var(--sage-100)] border-transparent text-[var(--sage-700)]"}`}
                  >Ongoing</button>
                </div>
              </div>
              <SageButton
                variant="secondary"
                disabled={!draftMed.name}
                onClick={() => { setMeds([...meds, draftMed]); setDraftMed({ name: "", dosage: "", timesPerDay: 1, durationDays: null }); }}
                className="w-full"
              >
                + Add medication
              </SageButton>
            </SageCard>
            <SageCard className="!bg-[var(--sage-100)] !border-[var(--sage-300)] space-y-3">
              <RambleButton onTranscript={onRambleMeds} label="Or just speak" />
              {rambleEcho && step === 3 && (
                <HighlightedTranscript transcript={rambleEcho.transcript} phrases={rambleEcho.phrases} />
              )}
            </SageCard>
          </div>
        )}

        <div className="mt-auto pt-8 flex gap-2">
          <SageButton
            variant="secondary"
            onClick={() => step > 1 ? setStep(step - 1) : navigate({ to: "/login" })}
            disabled={submitting}
          >
            Back
          </SageButton>
          <SageButton
            variant="ghost"
            onClick={() => {
              try { sessionStorage.setItem("sage:onboarding-snoozed", "1"); } catch {}
              navigate({ to: "/home", replace: true });
            }}
            disabled={submitting}
            className="flex-1"
          >
            Revisit later
          </SageButton>
          <SageButton onClick={next} disabled={submitting} className="flex-1">
            {submitting ? "Saving…" : step === 3 ? "Finish" : "Continue"}
          </SageButton>
        </div>
      </div>
    </main>
  );
}