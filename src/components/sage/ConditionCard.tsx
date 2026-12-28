import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Stethoscope, Pill, Calendar, Activity, Pencil } from "lucide-react";
import { ConditionEditSheet } from "@/components/sage/ConditionEditSheet";
import { listConditionMilestones } from "@/lib/conditions.functions";
import {
  buildTimelineRange,
  positionPct,
  formatRecoveryLabel,
  estimatedRecoveryDays,
} from "@/lib/condition-recovery";

// Heuristic mapping medication name → condition tokens
const MED_TO_CONDITION: Record<string, string[]> = {
  metformin: ["diabetes"],
  insulin: ["diabetes"],
  lisinopril: ["hypertension", "blood_pressure"],
  amlodipine: ["hypertension"],
  sumatriptan: ["migraine"],
  topiramate: ["migraine"],
  sertraline: ["anxiety", "depression"],
  fluoxetine: ["anxiety", "depression"],
  ibuprofen: ["pain", "arthritis"],
};

// Heuristic mapping condition tokens → likely specialty keywords
const CONDITION_TO_SPECIALTY: Record<string, string[]> = {
  diabetes: ["endocrin"],
  hypertension: ["cardio", "general"],
  migraine: ["neuro"],
  anxiety: ["psych", "mental"],
  depression: ["psych", "mental"],
  asthma: ["pulmon"],
};

function tokensFor(conditionType: string) {
  return conditionType.toLowerCase().split(/[_\s]+/);
}

export function findMedsForCondition(condition: any, allMeds: any[]) {
  const tokens = tokensFor(condition.condition_type);
  return allMeds.filter((m) => {
    const key = (m.name ?? "").toLowerCase();
    const mapped = MED_TO_CONDITION[key] ?? [];
    return mapped.some((t) => tokens.includes(t));
  });
}

export function findDoctorForCondition(condition: any, visits: any[]) {
  const tokens = tokensFor(condition.condition_type);
  const specialtyKeys = tokens.flatMap((t) => CONDITION_TO_SPECIALTY[t] ?? []);
  const match = visits.find((v) =>
    specialtyKeys.some((k) => (v.specialty ?? "").toLowerCase().includes(k)),
  );
  return match ?? null;
}

export function ConditionCard({
  condition,
  medications,
  visits,
  nextAppointment,
  context = "conditions",
}: {
  condition: any;
  medications: any[];
  visits: any[];
  nextAppointment: any | null;
  context?: "home" | "conditions";
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const meds = findMedsForCondition(condition, medications);
  const attachedVisit = visits.find((v) => v.condition_id === condition.id) ?? null;
  const doctor = attachedVisit ?? findDoctorForCondition(condition, visits);
  const lastVisit = doctor ?? visits[0] ?? null;
  const next = nextAppointment ?? null;

  const range = buildTimelineRange(
    condition.condition_type,
    condition.diagnosis_date,
    next?.preferred_date ?? null,
    lastVisit?.visited_at ?? null,
  );
  const todayPct = positionPct(range, Date.now());
  const recoveryLabel = formatRecoveryLabel(condition.condition_type);

  // Lazy-load milestones only when expanded
  const fetchMilestones = useServerFn(listConditionMilestones);
  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", condition.id],
    queryFn: () => fetchMilestones({ data: { condition_id: condition.id } }),
    enabled: open,
  });

  // Build markers for the visual timeline
  const conditionVisits = visits.filter((v) => v.condition_id === condition.id);
  const markers: { ms: number; label: string; kind: "diagnosis" | "visit" | "milestone" | "next" }[] = [];
  if (condition.diagnosis_date) {
    markers.push({ ms: new Date(condition.diagnosis_date).getTime(), label: "Diagnosed", kind: "diagnosis" });
  }
  for (const v of conditionVisits) {
    if (!v.visited_at) continue;
    markers.push({
      ms: new Date(v.visited_at).getTime(),
      label: v.doctor_name ?? v.specialty ?? "Visit",
      kind: "visit",
    });
  }
  for (const m of milestones as any[]) {
    markers.push({ ms: new Date(m.occurred_at).getTime(), label: m.title, kind: "milestone" });
  }
  if (next?.preferred_date) {
    markers.push({ ms: new Date(next.preferred_date).getTime(), label: "Next review", kind: "next" });
  }
  markers.sort((a, b) => a.ms - b.ms);

  function handleEdit() {
    if (context === "home") {
      navigate({ to: "/conditions" });
    } else {
      setEditing(true);
    }
  }

  const label = condition.label ?? condition.condition_type.replace(/_/g, " ");

  return (
    <div className="rounded-[24px] bg-[var(--card-white)] border border-[var(--border)] shadow-card overflow-hidden">
      <div className="flex items-center px-5 py-4 gap-2">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex-1 text-left flex items-center gap-3 press min-w-0"
          aria-expanded={open}
        >
          <div className="size-10 rounded-full bg-[var(--sage-100)] flex items-center justify-center shrink-0">
            <Activity className="size-5 text-[var(--sage-500)]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-h3 text-dark capitalize truncate">{label}</div>
            <div className="text-small text-[var(--mid)] truncate">
              {doctor?.doctor_name ? `Care from ${doctor.doctor_name}` : "No assigned doctor yet"}
              {meds.length > 0 && ` · ${meds.length} med${meds.length > 1 ? "s" : ""}`}
            </div>
          </div>
        </button>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Collapse" : "Expand"}
          className="size-9 rounded-full grid place-items-center hover:bg-[var(--sage-100)] transition"
        >
          <ChevronDown className={`size-5 text-[var(--mid)] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {/* Collapsed mini-timeline */}
      {!open && (
        <div className="px-5 pb-4">
          <div className="relative h-2">
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-[var(--sage-100)] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${todayPct}%`, background: "var(--gradient-sage)" }}
              />
            </div>
            {markers.map((m, i) => {
              const p = positionPct(range, m.ms);
              return (
                <span
                  key={i}
                  className="absolute top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-[var(--sage-500)]/70"
                  style={{ left: `calc(${p}% - 3px)` }}
                  aria-hidden
                />
              );
            })}
            <div
              className="absolute top-1/2 -translate-y-1/2 size-3 rounded-full bg-white border-2 border-[var(--sage-500)] shadow-soft"
              style={{ left: `calc(${todayPct}% - 6px)` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-[var(--mid)]">
            <span>{condition.diagnosis_date ? new Date(condition.diagnosis_date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Start"}</span>
            <span className="text-[var(--sage-500)] font-medium">{Math.round(todayPct)}%</span>
            <span>{recoveryLabel}</span>
          </div>
        </div>
      )}

      {/* Expanded detail */}
      {open && (
        <div className="px-5 pb-5 pt-1 space-y-4 border-t border-[var(--border)]/70 bg-[var(--off-white)]/40 animate-fade-up">
          <ExpandedTimeline range={range} todayPct={todayPct} markers={markers} recoveryLabel={recoveryLabel} />

          {doctor && (
            <Detail icon={<Stethoscope className="size-4" />} label="Assigned doctor">
              <div className="text-body text-dark">{doctor.doctor_name}</div>
              <div className="text-small text-[var(--mid)]">{doctor.specialty}</div>
            </Detail>
          )}

          {meds.length > 0 && (
            <Detail icon={<Pill className="size-4" />} label="Medications">
              <ul className="space-y-1.5">
                {meds.map((m) => (
                  <li key={m.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-body text-dark">{m.name}</span>
                    <span className="text-small text-[var(--mid)]">
                      {m.dosage} · {m.frequency}
                    </span>
                  </li>
                ))}
              </ul>
            </Detail>
          )}

          <Detail icon={<Calendar className="size-4" />} label="Milestones">
            <ol className="relative space-y-3 pl-4 border-l border-[var(--sage-300)]/60">
              {markers.length === 0 && (
                <li className="text-small text-[var(--mid)] italic">No milestones logged yet.</li>
              )}
              {markers.map((m, i) => {
                const isPast = m.ms < Date.now();
                return (
                  <Milestone
                    key={i}
                    date={new Date(m.ms).toISOString()}
                    title={m.label}
                    future={!isPast}
                  />
                );
              })}
              {!range.isChronic && (
                <Milestone date={new Date(range.end).toISOString()} title={`Estimated recovery (${recoveryLabel})`} future />
              )}
            </ol>
          </Detail>

          {condition.notes && (
            <p className="text-small text-[var(--mid)] italic">{condition.notes}</p>
          )}

          <div className="flex justify-end pt-1">
            <button
              onClick={handleEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--sage-100)] text-[var(--sage-700)] text-[13px] font-semibold press"
            >
              <Pencil className="size-3.5" />
              {context === "home" ? "Edit in My Conditions" : "Edit condition"}
            </button>
          </div>
        </div>
      )}
      {editing && (
        <ConditionEditSheet
          condition={condition}
          visits={visits}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function ExpandedTimeline({
  range,
  todayPct,
  markers,
  recoveryLabel,
}: {
  range: ReturnType<typeof buildTimelineRange>;
  todayPct: number;
  markers: { ms: number; label: string; kind: "diagnosis" | "visit" | "milestone" | "next" }[];
  recoveryLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const fmt = (ms: number) =>
    new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const kindColor: Record<string, string> = {
    diagnosis: "bg-[var(--sage-600)]",
    visit: "bg-[var(--gold)]",
    milestone: "bg-[var(--sage-400)]",
    next: "bg-white border-2 border-[var(--sage-500)]",
  };
  const active = hover != null ? markers[hover] : null;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-[11px] uppercase tracking-wider text-[var(--mid)]">Recovery timeline</div>
        <div className="text-[11px] text-[var(--sage-600)] font-medium">{recoveryLabel}</div>
      </div>
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-[var(--sage-100)] overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${todayPct}%`, background: "var(--gradient-sage)" }}
          />
        </div>
        {markers.map((m, i) => {
          const p = positionPct(range, m.ms);
          return (
            <button
              type="button"
              key={i}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover((h) => (h === i ? null : h))}
              onFocus={() => setHover(i)}
              onBlur={() => setHover((h) => (h === i ? null : h))}
              className={`absolute top-1/2 -translate-y-1/2 size-3 rounded-full ${kindColor[m.kind]} shadow-soft hover:scale-125 transition-transform`}
              style={{ left: `calc(${p}% - 6px)` }}
              aria-label={`${m.label} — ${fmt(m.ms)}`}
            />
          );
        })}
        <div
          className="absolute top-1/2 -translate-y-1/2 size-4 rounded-full bg-white border-2 border-[var(--sage-500)] shadow-soft pointer-events-none"
          style={{ left: `calc(${todayPct}% - 8px)` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-[var(--mid)]">
        <span>{fmt(range.start)}</span>
        <span className="text-[var(--sage-500)] font-medium">Today</span>
        <span>{fmt(range.end)}</span>
      </div>
      {active && (
        <div className="mt-2 rounded-[12px] bg-[var(--sage-100)] px-3 py-2 text-small text-dark animate-fade-up">
          <span className="font-medium">{active.label}</span>
          <span className="text-[var(--mid)]"> · {fmt(active.ms)}</span>
        </div>
      )}
    </div>
  );
}

function Detail({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--mid)] mb-1.5">
        <span className="text-[var(--sage-500)]">{icon}</span>
        {label}
      </div>
      {children}
    </div>
  );
}

function Milestone({ date, title, current, future }: { date: string | null; title: string; current?: boolean; future?: boolean }) {
  return (
    <li className="relative">
      <span
        className={`absolute -left-[19px] top-1.5 size-2.5 rounded-full border-2 ${
          current
            ? "bg-[var(--sage-500)] border-white shadow-soft"
            : future
              ? "bg-white border-[var(--sage-300)]"
              : "bg-[var(--sage-300)] border-white"
        }`}
      />
      <div className={`text-body ${future ? "text-[var(--mid)]" : "text-dark"} ${current ? "font-medium text-[var(--sage-500)]" : ""}`}>
        {title}
      </div>
      {date && (
        <div className="text-small text-[var(--mid)]">
          {new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
        </div>
      )}
    </li>
  );
}
