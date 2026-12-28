import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getMyProfile } from "@/lib/profile.functions";
import { submitCheckIn, submitVitals, rambleExtract } from "@/lib/checkin.functions";
import { RambleButton } from "@/components/sage/RambleButton";
import { CelebrationOverlay } from "@/components/sage/Celebration";
import { EmojiScale, PainSlider, Chip, Toggle, SageButton, SageInput, TintedCard, Eyebrow } from "@/components/sage/primitives";
import { SingleSprig } from "@/components/botanical";
import { StreakPill } from "@/components/sage/StreakPill";
import { ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/check-in")({
  head: () => ({ meta: [{ title: "Daily Check-In — Sage" }] }),
  component: CheckIn,
});

function CheckIn() {
  const fetchProfile = useServerFn(getMyProfile);
  const submit = useServerFn(submitCheckIn);
  const submitVitalsFn = useServerFn(submitVitals);
  const ramble = useServerFn(rambleExtract);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const [tab, setTab] = useState<"daily" | "vitals">("daily");
  const [mood, setMood] = useState(3);
  const [pain, setPain] = useState(0);
  const [taken, setTaken] = useState<Record<string, boolean>>({});
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [bloodSugar, setBloodSugar] = useState("");
  const [result, setResult] = useState<{ summary: string; streak: number } | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const conditions = data?.conditions ?? [];
  const condTypes: string[] = conditions.map((c: any) => c.condition_type);
  const has = (re: RegExp) => condTypes.some((t) => re.test(t));
  const isDiabetic = has(/diab/);
  const isHypertensive = has(/hyperten|pressure/);
  const isPostSurg = has(/post_surg|surgery|recovery/);
  const isAsthma = has(/asthma/);
  const isMigraine = has(/migrain/);

  // Recovery stage from earliest diagnosis date
  const oldest = conditions
    .map((c: any) => c.diagnosis_date ? new Date(c.diagnosis_date).getTime() : null)
    .filter((t): t is number => typeof t === "number")
    .sort((a, b) => a - b)[0];
  const daysSince = oldest ? Math.floor((Date.now() - oldest) / (1000 * 60 * 60 * 24)) : null;
  const stage: "early" | "mid" | "late" | null =
    daysSince == null ? null : daysSince < 30 ? "early" : daysSince < 120 ? "mid" : "late";

  const isJoint = has(/acl|knee|joint|sprain|tear|ligament/);
  const isAnxiety = has(/anxiet|depress|mood/);

  // Modular extra metric inputs
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [weight, setWeight] = useState("");
  const [peakFlow, setPeakFlow] = useState("");
  const [inhalerUses, setInhalerUses] = useState("");
  const [woundStatus, setWoundStatus] = useState<string>("");
  const [mobility, setMobility] = useState<number>(3);
  const [jointMobility, setJointMobility] = useState<number>(3);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [vitalsNotes, setVitalsNotes] = useState("");

  const SYMPTOMS = ["Fatigue", "Headache", "Dizziness", "Nausea", "Thirst", "Blurred vision", "Pain", "Shortness of breath"];
  const MIGRAINE_TRIGGERS = ["Stress", "Sleep", "Food", "Screens", "Weather", "Period"];
  const WOUND_OPTS = ["Healing well", "Same as yesterday", "Looks concerning"];


  async function onSubmitVitals() {
    const metrics: Record<string, any> = {};
    if (bloodSugar) metrics.blood_sugar_mmol = parseFloat(bloodSugar);
    if (systolic && diastolic) metrics.blood_pressure = { systolic: parseInt(systolic), diastolic: parseInt(diastolic) };
    if (heartRate) metrics.heart_rate_bpm = parseInt(heartRate);
    if (weight) metrics.weight_kg = parseFloat(weight);
    if (peakFlow) metrics.peak_flow = parseInt(peakFlow);
    if (inhalerUses) metrics.inhaler_uses = parseInt(inhalerUses);
    if (woundStatus) metrics.wound_status = woundStatus;
    if (mobility !== 3) metrics.mobility_score = mobility;
    if (jointMobility !== 3) metrics.joint_mobility_score = jointMobility;
    if (triggers.length) metrics.migraine_triggers = triggers;
    if (Object.keys(metrics).length === 0) {
      toast.error("Enter at least one measurement.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitVitalsFn({ data: { metrics, notes: vitalsNotes || undefined } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile"] }),
        qc.invalidateQueries({ queryKey: ["checkIns"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["activities"] }),
      ]);
      toast.success("Vitals saved.");
      // reset
      setBloodSugar(""); setSystolic(""); setDiastolic(""); setHeartRate(""); setWeight("");
      setPeakFlow(""); setInhalerUses(""); setWoundStatus(""); setMobility(3); setJointMobility(3); setTriggers([]); setVitalsNotes("");
      nav({ to: "/health" });
    } catch (e: any) {
      toast.error(e.message ?? "Failed to save vitals");
    } finally {
      setSubmitting(false);
    }
  }



  async function onRamble(text: string) {
    try {
      const r: any = await ramble({ data: { transcript: text, mode: "check_in" } });
      if (typeof r?.mood_score === "number") setMood(Math.max(1, Math.min(5, Math.round(r.mood_score))));
      if (typeof r?.pain_score === "number") setPain(Math.max(0, Math.min(10, Math.round(r.pain_score))));
      if (Array.isArray(r?.symptoms)) setSymptoms((s) => Array.from(new Set([...s, ...r.symptoms])));
      if (typeof r?.blood_sugar === "number") setBloodSugar(String(r.blood_sugar));
      if (Array.isArray(r?.medications_taken) && data?.medications) {
        const next = { ...taken };
        for (const med of data.medications) {
          if (r.medications_taken.some((m: string) => m.toLowerCase().includes(med.name.toLowerCase()))) next[med.id] = true;
        }
        setTaken(next);
      }
      toast.success("Form filled from your voice.");
    } catch (e: any) { toast.error(e.message ?? "Couldn't process voice"); }
  }

  async function onSubmit() {
    setSubmitting(true);
    try {
      const metrics: Record<string, any> = {};
      if (bloodSugar) metrics.blood_sugar = parseFloat(bloodSugar);
      const res = await submit({ data: { mood_score: mood, pain_score: pain, medications_taken: taken, symptoms, condition_metrics: metrics } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile"] }),
        qc.invalidateQueries({ queryKey: ["checkIns"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["activities"] }),
      ]);
      setResult({ summary: res.summary, streak: res.streak });
      setCelebrating(true);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  }

  if (result && celebrating) {
    return <CelebrationOverlay day={result.streak} onDone={() => setCelebrating(false)} />;
  }

  if (result) {
    return (
      <div className="px-6 py-8 pb-12 min-h-[calc(100vh-3.5rem)] animate-fade-up">
        <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[24px] p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-h1 text-dark">Today's Summary</h2>
            <span className="text-small text-[var(--mid)]">{new Date().toLocaleDateString()}</span>
          </div>
          <div className="flex gap-3">
            <div className="flex-1 bg-[var(--sage-100)] rounded-[12px] p-3 text-center">
              <p className="text-2xl">{["😞","😕","😐","🙂","😄"][mood-1]}</p>
              <p className="text-micro text-[var(--mid)] mt-1">Mood {mood}/5</p>
            </div>
            <div className="flex-1 bg-[var(--sage-100)] rounded-[12px] p-3 text-center">
              <p className="font-mono text-2xl text-[var(--sage-500)]">{pain}/10</p>
              <p className="text-micro text-[var(--mid)] mt-1">Pain</p>
            </div>
          </div>
          <p className="text-body text-[var(--mid)] leading-relaxed">{result.summary}</p>
          <div className="border-t border-[var(--border)] pt-5 space-y-2">
            <SageButton onClick={() => nav({ to: "/health" })} className="w-full">View My Health →</SageButton>
            <SageButton variant="ghost" onClick={() => nav({ to: "/home" })} className="w-full">Done for now</SageButton>
          </div>
        </div>
      </div>
    );
  }

  const streak = data?.profile?.streak_count ?? 0;

  return (
    <div className="-mt-14 pb-10 min-h-[calc(100vh-3.5rem)]">
      {/* sage header */}
      <div className="relative bg-[var(--sage-500)] pt-3 pb-4 px-6 rounded-b-[20px] overflow-hidden">
        <SingleSprig className="absolute top-0 right-0 w-[60px] text-white opacity-20" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => nav({ to: "/home" })}
            aria-label="Back to home"
            className="min-w-9 min-h-9 size-9 grid place-items-center -ml-2 text-white rounded-full hover:bg-white/10"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h1 className="text-h3 text-white">Daily Check-In</h1>
          <div className="ml-auto">
            <StreakPill days={streak} />
          </div>
        </div>
      </div>

      <div className="px-6 mt-4 space-y-8">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 bg-[var(--sage-100)] rounded-full p-1">
          {([
            { k: "daily", label: "Daily" },
            { k: "vitals", label: "Measure Vitals" },
          ] as const).map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`py-2.5 rounded-full text-small font-medium transition ${
                tab === t.k
                  ? "bg-[var(--card-white)] text-[var(--sage-500)] shadow-card"
                  : "text-[var(--mid)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "daily" && (
          <>
            {/* Mood */}
            <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
              <h2 className="text-h2 text-dark mb-4">How do you feel today?</h2>
              <EmojiScale value={mood} onChange={setMood} />
            </div>

            {/* Pain */}
            <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
              <h2 className="text-h2 text-dark mb-4">Pain level right now</h2>
              <PainSlider value={pain} onChange={setPain} />
            </div>

            {/* Meds */}
            {data?.medications?.length ? (
              <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
                <h2 className="text-h2 text-dark mb-4">Medications today</h2>
                <div className="space-y-3">
                  {data.medications.map((m: any) => (
                    <div key={m.id} className="flex items-center justify-between">
                      <div>
                        <p className="text-body text-dark font-medium">{m.name}</p>
                        <p className="text-small text-[var(--mid)]">{m.dosage} · {m.frequency}</p>
                      </div>
                      <Toggle checked={!!taken[m.id]} onChange={(v) => setTaken({ ...taken, [m.id]: v })} />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Symptoms */}
            <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
              <h2 className="text-h2 text-dark mb-4">Any symptoms?</h2>
              <div className="flex flex-wrap gap-2">
                {SYMPTOMS.map((s) => (
                  <Chip key={s} selected={symptoms.includes(s)} onClick={() => setSymptoms((p) => p.includes(s) ? p.filter((x) => x !== s) : [...p, s])}>{s}</Chip>
                ))}
              </div>
            </div>

            {/* Diabetes-specific */}
            {isDiabetic && (
              <TintedCard tint="sage">
                <Eyebrow>Type 2 Diabetes</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Blood sugar reading</h2>
                <div className="flex items-center gap-2">
                  <SageInput type="number" step="0.1" value={bloodSugar} onChange={(e) => setBloodSugar(e.target.value)} placeholder="e.g. 7.2" className="flex-1" />
                  <span className="text-small text-[var(--mid)]">mmol/L</span>
                </div>
              </TintedCard>
            )}

            {/* Ramble */}
            <div className="bg-[var(--sage-100)] rounded-[16px] p-5 flex flex-col items-center">
              <RambleButton onTranscript={onRamble} label="Or just talk" />
            </div>

            <SageButton onClick={onSubmit} disabled={submitting} className="w-full">
              {submitting ? "Saving…" : "Submit Check-In"}
            </SageButton>
          </>
        )}

        {tab === "vitals" && (
          <>
            <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
              <Eyebrow>Always available</Eyebrow>
              <h2 className="text-h2 text-dark mt-1 mb-4">Core measurements</h2>
              <div className="space-y-4">
                <div>
                  <Eyebrow>Blood pressure</Eyebrow>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <SageInput type="number" inputMode="numeric" value={systolic} onChange={(e) => setSystolic(e.target.value)} placeholder="Systolic 120" />
                    <SageInput type="number" inputMode="numeric" value={diastolic} onChange={(e) => setDiastolic(e.target.value)} placeholder="Diastolic 80" />
                  </div>
                  {data?.profile?.baseline_systolic && data?.profile?.baseline_diastolic ? (
                    <p className="text-micro text-[var(--mid)] mt-1.5">Baseline: {data.profile.baseline_systolic}/{data.profile.baseline_diastolic}</p>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <Eyebrow>Heart rate (bpm)</Eyebrow>
                    <div className="mt-2"><SageInput type="number" inputMode="numeric" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} placeholder="72" /></div>
                  </label>
                  <label className="block">
                    <Eyebrow>Weight (kg)</Eyebrow>
                    <div className="mt-2"><SageInput type="number" step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="72.0" /></div>
                  </label>
                </div>
              </div>
            </div>

            {isDiabetic && (
              <TintedCard tint="sage">
                <Eyebrow>Type 2 Diabetes</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Blood sugar</h2>
                <div className="flex items-center gap-2">
                  <SageInput type="number" step="0.1" value={bloodSugar} onChange={(e) => setBloodSugar(e.target.value)} placeholder="e.g. 7.2" className="flex-1" />
                  <span className="text-small text-[var(--mid)]">mmol/L</span>
                </div>
                {data?.profile?.baseline_glucose ? (
                  <p className="text-micro text-[var(--mid)] mt-1.5">Baseline: {data.profile.baseline_glucose} mmol/L</p>
                ) : null}
              </TintedCard>
            )}

            {isAsthma && (
              <TintedCard tint="sage">
                <Eyebrow>Asthma</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Lung function</h2>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <Eyebrow>Peak flow (L/min)</Eyebrow>
                    <div className="mt-2"><SageInput type="number" inputMode="numeric" value={peakFlow} onChange={(e) => setPeakFlow(e.target.value)} placeholder="450" /></div>
                  </label>
                  <label className="block">
                    <Eyebrow>Inhaler uses today</Eyebrow>
                    <div className="mt-2"><SageInput type="number" inputMode="numeric" value={inhalerUses} onChange={(e) => setInhalerUses(e.target.value)} placeholder="0" /></div>
                  </label>
                </div>
              </TintedCard>
            )}

            {isPostSurg && (
              <TintedCard tint="sage">
                <Eyebrow>Post-Surgery Recovery</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Healing check</h2>
                <div className="flex flex-wrap gap-2 mb-4">
                  {WOUND_OPTS.map((w) => (
                    <Chip key={w} selected={woundStatus === w} onClick={() => setWoundStatus(woundStatus === w ? "" : w)}>{w}</Chip>
                  ))}
                </div>
                <Eyebrow>Mobility (1 limited – 5 full)</Eyebrow>
                <div className="mt-2"><PainSlider value={mobility} onChange={setMobility} min={1} max={5} /></div>
              </TintedCard>
            )}

            {isJoint && (
              <TintedCard tint="sage">
                <Eyebrow>Joint / ACL</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Range of motion</h2>
                <Eyebrow>Mobility (1 limited – 5 full)</Eyebrow>
                <div className="mt-2"><PainSlider value={jointMobility} onChange={setJointMobility} min={1} max={5} /></div>
              </TintedCard>
            )}

            {isMigraine && (
              <TintedCard tint="sage">
                <Eyebrow>Migraine</Eyebrow>
                <h2 className="text-h2 text-dark mt-1 mb-3">Triggers today</h2>
                <div className="flex flex-wrap gap-2">
                  {MIGRAINE_TRIGGERS.map((t) => (
                    <Chip key={t} selected={triggers.includes(t)} onClick={() => setTriggers((p) => p.includes(t) ? p.filter((x) => x !== t) : [...p, t])}>{t}</Chip>
                  ))}
                </div>
              </TintedCard>
            )}

            <div className="bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] p-5 shadow-card">
              <Eyebrow>Notes (optional)</Eyebrow>
              <div className="mt-2">
                <SageInput value={vitalsNotes} onChange={(e) => setVitalsNotes(e.target.value)} placeholder="Anything noteworthy?" />
              </div>
            </div>

            <SageButton onClick={onSubmitVitals} disabled={submitting} className="w-full">
              {submitting ? "Saving…" : "Save Vitals"}
            </SageButton>
          </>
        )}
      </div>
    </div>
  );
}
