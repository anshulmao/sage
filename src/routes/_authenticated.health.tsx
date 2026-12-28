import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, BarChart, Bar, CartesianGrid,
} from "recharts";
import { getDashboard } from "@/lib/dashboard.functions";
import { getMyProfile, updateProfile } from "@/lib/profile.functions";
import { SageFAB } from "@/components/sage/FAB";
import { CornerFrond } from "@/components/botanical";
import { CheckInHeatmap } from "@/components/sage/Heatmap";
import { Sparkles, Activity, Heart, Droplet, Ruler, Scale, Pencil, X, Check, Calendar, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/health")({
  head: () => ({ meta: [{ title: "My Health — Sage" }] }),
  component: HealthPage,
});

function splitBrief(text: string): string[] {
  if (!text) return [];
  return text.split(/\r?\n|(?:^|\s)[•\-*]\s+/).map((s) => s.trim()).filter(Boolean).slice(0, 5);
}

function ageFromDOB(dob: string | null | undefined): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
}

function HealthPage() {
  const fetchDash = useServerFn(getDashboard);
  const fetchProfile = useServerFn(getMyProfile);
  const updateFn = useServerFn(updateProfile);
  const qc = useQueryClient();
  const nav = useNavigate();

  const { data: dash } = useQuery({ queryKey: ["dashboard"], queryFn: () => fetchDash() });
  const { data: prof } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const profile = prof?.profile;
  const conditions = dash?.conditions ?? [];
  const checkIns = dash?.checkIns ?? [];
  const medications = dash?.medications ?? [];
  const brief = dash?.brief ?? "";
  const bullets = splitBrief(brief);
  const age = ageFromDOB(profile?.date_of_birth);
  const condTypes = conditions.map((c: any) => c.condition_type as string);
  const isDiabetic = condTypes.some((t) => /diab/.test(t));
  const isHypertensive = condTypes.some((t) => /hyperten|pressure/.test(t));

  /* ---- Editable vitals ---- */
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    height_cm: "", weight_kg: "", blood_type: "",
    baseline_systolic: "", baseline_diastolic: "", baseline_glucose: "",
  });
  useEffect(() => {
    if (!profile) return;
    setForm({
      height_cm: profile.height_cm?.toString() ?? "",
      weight_kg: profile.weight_kg?.toString() ?? "",
      blood_type: profile.blood_type ?? "",
      baseline_systolic: profile.baseline_systolic?.toString() ?? "",
      baseline_diastolic: profile.baseline_diastolic?.toString() ?? "",
      baseline_glucose: profile.baseline_glucose?.toString() ?? "",
    });
  }, [profile]);

  async function saveVitals() {
    const payload: any = {};
    if (form.height_cm) payload.height_cm = parseFloat(form.height_cm);
    if (form.weight_kg) payload.weight_kg = parseFloat(form.weight_kg);
    if (form.blood_type) payload.blood_type = form.blood_type;
    if (form.baseline_systolic) payload.baseline_systolic = parseInt(form.baseline_systolic, 10);
    if (form.baseline_diastolic) payload.baseline_diastolic = parseInt(form.baseline_diastolic, 10);
    if (form.baseline_glucose) payload.baseline_glucose = parseFloat(form.baseline_glucose);
    try {
      await updateFn({ data: payload });
      await qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Vitals updated");
      setEditing(false);
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't save");
    }
  }

  /* ---- Trend data from check-ins ---- */
  const trend = [...checkIns]
    .slice(0, 30)
    .reverse()
    .map((c: any) => ({
      date: new Date(c.logged_at).toLocaleDateString("en", { month: "numeric", day: "numeric" }),
      pain: c.pain_score,
      mood: c.mood_score,
      sugar: c.condition_metrics?.blood_sugar ?? null,
      systolic: c.condition_metrics?.systolic ?? null,
      diastolic: c.condition_metrics?.diastolic ?? null,
      weight: c.condition_metrics?.weight_kg ?? null,
    }));

  const latestSugar = [...checkIns].find((c: any) => (c.condition_metrics as any)?.blood_sugar != null) as any;
  const latestBP = [...checkIns].find((c: any) => (c.condition_metrics as any)?.systolic != null) as any;


  /* ---- Med adherence (last 14d) ---- */
  const adherenceMap = new Map<string, { taken: number; total: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("en", { month: "numeric", day: "numeric" });
    adherenceMap.set(key, { taken: 0, total: medications.length });
  }
  for (const c of checkIns) {
    const d = new Date(c.logged_at);
    const key = d.toLocaleDateString("en", { month: "numeric", day: "numeric" });
    const row = adherenceMap.get(key);
    if (!row) continue;
    const taken = Object.values(c.medications_taken ?? {}).filter(Boolean).length;
    row.taken = Math.max(row.taken, taken);
  }
  const adherence = Array.from(adherenceMap.entries()).map(([date, v]) => ({
    date,
    pct: v.total > 0 ? Math.round((v.taken / v.total) * 100) : 0,
  }));

  /* ---- Recovery progress per condition (avg) ---- */
  function recoveryPct(c: any): number {
    const start = c.diagnosis_date ? new Date(c.diagnosis_date).getTime() : null;
    if (!start) return 50;
    const end = start + 1000 * 60 * 60 * 24 * 180; // assume 180d recovery horizon
    const pct = ((Date.now() - start) / (end - start)) * 100;
    return Math.max(5, Math.min(95, pct));
  }
  const recoveryData = conditions.map((c: any) => ({
    name: (c.label ?? c.condition_type).replace(/_/g, " "),
    pct: Math.round(recoveryPct(c)),
  }));

  return (
    <div
      className="relative px-5 pt-3 pb-32 min-h-[calc(100vh-3.5rem)]"
      style={{ background: "var(--gradient-hero), var(--gradient-aurora)" }}
    >
      <CornerFrond className="absolute top-2 right-2 w-[140px] text-[var(--sage-200)] opacity-40 pointer-events-none" />

      <div className="relative mb-5 animate-fade-up">
        <p className="text-micro text-[var(--sage-500)]">Vitals & trends</p>
        <h1 className="text-display text-dark mt-1">My Health</h1>
      </div>

      <div className="grid grid-cols-6 gap-3 stagger">
        {/* Bullet brief */}
        {bullets.length > 0 && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5 overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-12 -right-10 size-40 rounded-full blur-3xl opacity-60"
              style={{ background: "var(--gradient-gold)" }}
            />
            <div className="flex items-center gap-2 mb-3 relative">
              <span className="grid place-items-center size-6 rounded-full" style={{ background: "var(--gradient-gold)" }}>
                <Sparkles className="size-3.5 text-white" />
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[var(--sage-600)] font-semibold">Sage Brief</span>
            </div>
            <ul className="space-y-1.5 relative">
              {bullets.map((b, i) => (
                <li key={i} className="flex gap-2 text-body text-dark leading-snug">
                  <span className="text-[var(--gold)] mt-2 size-1.5 rounded-full bg-[var(--gold)] shrink-0" />
                  <span className="flex-1">{b}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Vitals card */}
        <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-[var(--sage-500)]" />
              <span className="text-[11px] uppercase tracking-wider text-[var(--sage-600)] font-semibold">Your Vitals</span>
            </div>
            <button
              type="button"
              onClick={() => setEditing((e) => !e)}
              aria-label={editing ? "Cancel" : "Edit vitals"}
              className="size-8 rounded-full grid place-items-center hover:bg-[var(--sage-100)] text-[var(--sage-500)]"
            >
              {editing ? <X className="size-4" /> : <Pencil className="size-4" />}
            </button>
          </div>

          {!editing ? (
            <div className="grid grid-cols-3 gap-2">
              <VitalTile icon={<Ruler className="size-3.5" />} label="Height" value={profile?.height_cm ? `${profile.height_cm} cm` : "—"} />
              <VitalTile icon={<Scale className="size-3.5" />} label="Weight" value={profile?.weight_kg ? `${profile.weight_kg} kg` : "—"} />
              <VitalTile icon={<Sparkles className="size-3.5" />} label="Age" value={age != null ? `${age}` : "—"} />
              <VitalTile
                icon={<Heart className="size-3.5" />}
                label="Blood Pressure"
                value={
                  latestBP
                    ? `${latestBP.condition_metrics.systolic}/${latestBP.condition_metrics.diastolic}`
                    : profile?.baseline_systolic && profile?.baseline_diastolic
                      ? `${profile.baseline_systolic}/${profile.baseline_diastolic}`
                      : "—"
                }
                tag={latestBP ? "today" : profile?.baseline_systolic ? "baseline" : undefined}
              />
              <VitalTile
                icon={<Droplet className="size-3.5" />}
                label="Glucose"
                value={
                  latestSugar
                    ? `${latestSugar.condition_metrics.blood_sugar} mmol/L`
                    : profile?.baseline_glucose
                      ? `${profile.baseline_glucose} mmol/L`
                      : "—"
                }
                tag={latestSugar ? "today" : profile?.baseline_glucose ? "baseline" : undefined}
              />
              <VitalTile icon={<Heart className="size-3.5" />} label="Blood Type" value={profile?.blood_type || "—"} />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Height (cm)" value={form.height_cm} onChange={(v) => setForm({ ...form, height_cm: v })} type="number" />
              <Field label="Weight (kg)" value={form.weight_kg} onChange={(v) => setForm({ ...form, weight_kg: v })} type="number" />
              <Field label="Blood Type" value={form.blood_type} onChange={(v) => setForm({ ...form, blood_type: v })} placeholder="O+" />
              <Field label="BP Systolic" value={form.baseline_systolic} onChange={(v) => setForm({ ...form, baseline_systolic: v })} type="number" />
              <Field label="BP Diastolic" value={form.baseline_diastolic} onChange={(v) => setForm({ ...form, baseline_diastolic: v })} type="number" />
              <Field label="Glucose (mmol/L)" value={form.baseline_glucose} onChange={(v) => setForm({ ...form, baseline_glucose: v })} type="number" step="0.1" />
              <button
                onClick={saveVitals}
                className="col-span-2 mt-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-full text-white text-[13px] font-semibold shadow-card"
                style={{ background: "var(--gradient-emerald)" }}
              >
                <Check className="size-4" /> Save vitals
              </button>
            </div>
          )}
        </div>

        {/* Pain & mood chart */}
        {trend.length > 1 && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-h3 text-dark">Pain & Mood</span>
              <span className="text-[10px] uppercase tracking-wider text-[var(--mid)]">{trend.length}d</span>
            </div>
            <div className="h-44">
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <YAxis tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <Tooltip
                    contentStyle={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="pain" stroke="var(--alert-amber)" strokeWidth={2} dot={{ r: 2 }} name="Pain" />
                  <Line type="monotone" dataKey="mood" stroke="var(--sage-500)" strokeWidth={2} dot={{ r: 2 }} name="Mood" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Sugar trend (if applicable) */}
        {isDiabetic && trend.some((t) => t.sugar != null) && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-h3 text-dark">Blood sugar (mmol/L)</span>
              <Droplet className="size-4 text-[var(--sage-500)]" />
            </div>
            <div className="h-40">
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <YAxis tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="sugar" stroke="var(--sage-500)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* BP trend */}
        {isHypertensive && trend.some((t) => t.systolic != null) && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-h3 text-dark">Blood pressure</span>
              <Heart className="size-4 text-[var(--alert-red)]" />
            </div>
            <div className="h-40">
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <YAxis tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="systolic" stroke="var(--alert-red)" strokeWidth={2} dot={{ r: 2 }} name="Sys" />
                  <Line type="monotone" dataKey="diastolic" stroke="var(--sage-500)" strokeWidth={2} dot={{ r: 2 }} name="Dia" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Medication adherence */}
        {medications.length > 0 && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-h3 text-dark">Medication adherence (14d)</span>
              <span className="text-[10px] uppercase tracking-wider text-[var(--mid)]">% taken</span>
            </div>
            <div className="h-36">
              <ResponsiveContainer>
                <BarChart data={adherence} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 9, fill: "var(--mid)" }} stroke="var(--border)" />
                  <YAxis tick={{ fontSize: 10, fill: "var(--mid)" }} stroke="var(--border)" domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="pct" fill="var(--sage-500)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Recovery per condition */}
        {recoveryData.length > 0 && (
          <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-h3 text-dark">Recovery progress</span>
              <Link to="/conditions" className="text-[11px] font-semibold text-[var(--sage-500)]">Details →</Link>
            </div>
            <div className="space-y-3">
              {recoveryData.map((r) => (
                <div key={r.name}>
                  <div className="flex justify-between text-small mb-1">
                    <span className="text-dark capitalize">{r.name}</span>
                    <span className="text-[var(--mid)] font-mono">{r.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--sage-100)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${r.pct}%`, background: "var(--gradient-emerald)" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Symptom heatmap */}
        <div className="col-span-6 relative rounded-[24px] bg-white border border-[var(--border)] shadow-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-h3 text-dark">Check-in heatmap</span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--mid)]">12 weeks</span>
          </div>
          <CheckInHeatmap activities={(checkIns ?? []).map((c: any) => ({ activity_type: "check_in", logged_at: c.logged_at }))} selected={null} onSelect={() => {}} />
        </div>

        {dash?.nextAppointment && (
          <Link
            to="/visits"
            className="col-span-6 relative block rounded-[24px] p-5 text-white shadow-hero overflow-hidden press"
            style={{ background: "var(--gradient-emerald)" }}
          >
            <div className="flex items-center gap-2 mb-1 opacity-90 relative">
              <Calendar className="size-4" />
              <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">Upcoming</p>
            </div>
            <p className="text-h3 relative">{dash.nextAppointment.specialty}{dash.nextAppointment.doctor_name ? ` · ${dash.nextAppointment.doctor_name}` : ""}</p>
            <div className="flex justify-between items-center mt-2 relative">
              <p className="text-small opacity-90">{dash.nextAppointment.preferred_date} · {dash.nextAppointment.preferred_time_slot}</p>
              <ArrowRight className="size-4" />
            </div>
          </Link>
        )}
      </div>

      <SageFAB />
    </div>
  );
}

function VitalTile({ icon, label, value, tag }: { icon: React.ReactNode; label: string; value: string; tag?: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--sage-100)]/70 border border-[var(--sage-200)] p-3">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--sage-600)] font-semibold">
        <span className="text-[var(--sage-500)]">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="font-mono text-h3 text-dark leading-none">{value}</span>
      </div>
      {tag && <span className="text-[9px] uppercase tracking-wider text-[var(--sage-500)]/80 mt-1 inline-block">{tag}</span>}
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, step }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; step?: string }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider text-[var(--mid)] font-semibold">{label}</span>
      <input
        type={type}
        step={step}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-3 py-2.5 text-body text-dark focus:outline-none focus:border-[var(--sage-500)] focus:ring-[2px] focus:ring-[var(--sage-500)]/15 transition"
      />
    </label>
  );
}
