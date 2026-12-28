import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pill, Stethoscope, CalendarClock, Check } from "lucide-react";
import { AlertModal } from "@/components/sage/AlertModal";
import { SageButton } from "@/components/sage/primitives";
import { getDashboard } from "@/lib/dashboard.functions";
import { createNotification } from "@/lib/notifications.functions";

type AlertKind = "medication" | "see_doctor" | "schedule" | null;
const DEMO_ORDER: Exclude<AlertKind, null>[] = ["medication", "see_doctor", "schedule"];

const DISMISS_KEY = "sage.alerts.dismissed";

function loadDismissed(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(DISMISS_KEY) ?? "{}"); } catch { return {}; }
}
function dismiss(id: string, hours = 8) {
  const d = loadDismissed();
  d[id] = Date.now() + hours * 3600_000;
  localStorage.setItem(DISMISS_KEY, JSON.stringify(d));
}
function isDismissed(id: string) {
  const d = loadDismissed();
  return d[id] && d[id] > Date.now();
}

export function HomeAlerts() {
  const nav = useNavigate();
  const fetchDash = useServerFn(getDashboard);
  const createNotif = useServerFn(createNotification);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => fetchDash(), staleTime: 60_000 });
  const [active, setActive] = useState<AlertKind>(null);
  const [payload, setPayload] = useState<any>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [demoIdx, setDemoIdx] = useState(0);

  function showDemo(idx: number) {
    const kind = DEMO_ORDER[idx % DEMO_ORDER.length];
    setDemoMode(true);
    if (kind === "medication") {
      setPayload({ id: "synthetic-med", name: "Synthetic medication", dosage: "Example only", times_of_day: ["morning"] });
    } else if (kind === "see_doctor") {
      setPayload({ id: "synthetic-alert", content: "Synthetic review alert. No patient data." });
    } else {
      setPayload(null);
    }
    setActive(kind);
  }

  function closeDemo() {
    setActive(null);
    const next = demoIdx + 1;
    if (next < DEMO_ORDER.length) {
      setDemoIdx(next);
      setTimeout(() => showDemo(next), 200);
    } else {
      setDemoIdx(0);
      setDemoMode(false);
    }
  }

  useEffect(() => {
    function onDemo() {
      setDemoIdx(0);
      showDemo(0);
    }
    window.addEventListener("sage:demo-alert", onDemo as EventListener);
    return () => window.removeEventListener("sage:demo-alert", onDemo as EventListener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Persist a notification when an alert appears (dedupes server-side)
  async function persist(kind: string, title: string, body: string, severity: "info" | "warning" | "alert", action_route?: string, action_label?: string, related_id?: string) {
    try {
      await createNotif({ data: { kind, title, body, severity, action_route, action_label, related_id } });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["activities"] });
    } catch { /* ignore */ }
  }

  useEffect(() => {
    if (!data) return;
    if (demoMode) return;

    const seeDoc = (data.insights ?? []).find(
      (i: any) => i.severity === "warning" && /see (a )?doctor|consult|urgent/i.test(i.content) && !isDismissed(`doc-${i.id}`)
    );
    if (seeDoc) {
      setActive("see_doctor"); setPayload(seeDoc);
      persist("see_doctor", "Consider seeing a doctor", seeDoc.content, "alert", "/schedule", "Schedule visit", seeDoc.id);
      return;
    }

    const hour = new Date().getHours();
    const morningMed = (data.medications ?? []).find(
      (m: any) =>
        Array.isArray(m.times_of_day) &&
        m.times_of_day.includes("morning") &&
        hour >= 9 && hour < 14 &&
        !isDismissed(`med-${m.id}-${new Date().toDateString()}`)
    );
    if (morningMed) {
      setActive("medication"); setPayload(morningMed);
      persist("medication", `Time for ${morningMed.name}`, `${morningMed.dosage ?? ""} — ${(morningMed.times_of_day ?? []).join(", ")}`, "warning", "/check-in", "Log dose", morningMed.id);
      return;
    }

    if (!data.nextAppointment && !isDismissed("schedule-90d")) {
      setActive("schedule"); setPayload(null);
      persist("schedule", "Check-up due", "We don't see an upcoming visit. Consider scheduling a routine check-in.", "info", "/schedule", "Schedule");
      return;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!active) return null;

  if (active === "medication") {
    const closeFn = demoMode ? closeDemo : () => { dismiss(`med-${payload.id}-${new Date().toDateString()}`); setActive(null); };
    return (
      <AlertModal
        open
        tone="green"
        eyebrow={demoMode ? `Preview · Medication (1/3)` : "Medication Reminder"}
        title={`Time for ${payload.name}`}
        icon={<Pill className="size-12" />}
        onClose={closeFn}
      >
        <p className="text-body text-[var(--mid)]">
          {payload.dosage ? `${payload.dosage} — ` : ""}{(payload.times_of_day ?? []).join(", ")}
        </p>
        <div className="space-y-2 pt-2">
          <SageButton className="w-full" onClick={demoMode ? closeDemo : () => { dismiss(`med-${payload.id}-${new Date().toDateString()}`, 24); setActive(null); nav({ to: "/check-in" }); }}>
            <Check className="size-4" /> Log as taken
          </SageButton>
          <SageButton variant="secondary" className="w-full" onClick={demoMode ? closeDemo : () => { dismiss(`med-${payload.id}-${new Date().toDateString()}`, 1); setActive(null); }}>
            Remind me in an hour
          </SageButton>
          <SageButton variant="ghost" className="w-full" onClick={demoMode ? closeDemo : () => { dismiss(`med-${payload.id}-${new Date().toDateString()}`, 24); setActive(null); }}>
            Skip today
          </SageButton>
        </div>
      </AlertModal>
    );
  }

  if (active === "see_doctor") {
    return (
      <AlertModal
        open
        tone="red"
        eyebrow={demoMode ? "Preview · See a Doctor (2/3)" : "Consider Seeing a Doctor"}
        title="A pattern needs attention"
        icon={<Stethoscope className="size-12" />}
        dismissible={demoMode}
        onClose={demoMode ? closeDemo : () => { dismiss(`doc-${payload.id}`, 48); setActive(null); }}
      >
        <p className="text-body text-dark leading-relaxed">{payload.content}</p>
        <div className="space-y-2 pt-2">
          <SageButton variant="danger" className="w-full" onClick={demoMode ? closeDemo : () => { window.location.href = "tel:911"; }}>
            Call emergency services
          </SageButton>
          <SageButton className="w-full" onClick={demoMode ? closeDemo : () => { dismiss(`doc-${payload.id}`, 48); setActive(null); nav({ to: "/schedule" }); }}>
            Schedule appointment
          </SageButton>
          <SageButton variant="ghost" className="w-full" onClick={demoMode ? closeDemo : () => {
            if (confirm("Are you sure you want to dismiss this alert?")) {
              dismiss(`doc-${payload.id}`, 24); setActive(null);
            }
          }}>
            Dismiss
          </SageButton>
        </div>
      </AlertModal>
    );
  }

  return (
    <AlertModal
      open
      tone="amber"
      eyebrow={demoMode ? "Preview · Check-Up Due (3/3)" : "Check-Up Due"}
      title="It's been a while"
      icon={<CalendarClock className="size-12" />}
      onClose={demoMode ? closeDemo : () => { dismiss("schedule-90d", 24 * 7); setActive(null); }}
    >
      <p className="text-body text-[var(--mid)]">
        We don't see an upcoming visit on your calendar. Consider scheduling a routine check-in with your provider.
      </p>
      <div className="space-y-2 pt-2">
        <SageButton className="w-full" onClick={demoMode ? closeDemo : () => { dismiss("schedule-90d", 24 * 7); setActive(null); nav({ to: "/schedule" }); }}>
          Schedule now
        </SageButton>
        <SageButton variant="secondary" className="w-full" onClick={demoMode ? closeDemo : () => { dismiss("schedule-90d", 24); setActive(null); }}>
          Remind me tomorrow
        </SageButton>
        <SageButton variant="ghost" className="w-full" onClick={demoMode ? closeDemo : () => { dismiss("schedule-90d", 24 * 30); setActive(null); }}>
          I have one booked
        </SageButton>
      </div>
    </AlertModal>
  );
}
