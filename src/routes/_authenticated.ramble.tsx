import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Square, ArrowRight, Sparkles, Check, X, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { interpretRamble, applyRambleActions, type RambleAction } from "@/lib/ramble.functions";
import { cn } from "@/lib/utils";
import { extractSlots } from "@/lib/ramble-parse";

export const Route = createFileRoute("/_authenticated/ramble")({
  head: () => ({ meta: [{ title: "Ramble — Sage" }] }),
  component: RamblePage,
});

interface SR {
  start(): void; stop(): void;
  onresult: ((e: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: any) => void) | null;
  continuous: boolean; interimResults: boolean; lang: string;
}

type Intent = { route: string; label: string; tone: string; useSlots?: boolean };
const KEYWORD_MAP: { keys: RegExp; intent: Intent }[] = [
  { keys: /\b(schedul(e|ing)|appointment|book|reserve|set up a (call|visit)|next (tuesday|monday|wednesday|thursday|friday|saturday|sunday|week))\b/i,
    intent: { route: "/schedule", label: "Schedule an appointment", tone: "Schedule", useSlots: true } },
  { keys: /\b(visit|saw (the )?doc|met with|appointment notes|log a visit|after visit|just left|just got back)\b/i,
    intent: { route: "/record", label: "Log a visit", tone: "Log Visit" } },
  { keys: /\b(check[\s-]?in|log (my|today'?s) (mood|symptoms?)|how (i('?| a)m feel|i feel)|daily)\b/i,
    intent: { route: "/check-in", label: "Daily check-in", tone: "Check-In" } },
];
function detectIntent(text: string): Intent {
  for (const { keys, intent } of KEYWORD_MAP) if (keys.test(text)) return intent;
  return { route: "/ask", label: "Ask Sage", tone: "Ask" };
}

function extractKeywords(text: string): string[] {
  const stop = new Set([
    "the","a","an","and","or","but","of","to","for","with","in","on","at","by","is","am","are","was","were",
    "i","me","my","you","your","we","he","she","it","they","them","this","that","these","those",
    "have","has","had","do","does","did","be","been","being","so","then","just","now","very","really",
  ]);
  return Array.from(new Set(
    text.toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3 && !stop.has(w))
  )).slice(0, 12);
}

function RamblePage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const interpret = useServerFn(interpretRamble);
  const apply = useServerFn(applyRambleActions);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [level, setLevel] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [proposal, setProposal] = useState<{ actions: RambleAction[]; reply: string } | null>(null);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [applying, setApplying] = useState(false);
  const recRef = useRef<SR | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const fullText = (transcript + " " + interim).trim();
  const intent = useMemo(() => detectIntent(fullText), [fullText]);
  const keywords = useMemo(() => extractKeywords(fullText), [fullText]);
  const slots = useMemo(() => intent.useSlots ? extractSlots(fullText) : {}, [fullText, intent.useSlots]);

  useEffect(() => {
    const W: any = typeof window !== "undefined" ? window : null;
    const Ctor = W?.SpeechRecognition || W?.webkitSpeechRecognition;
    if (!Ctor) { setSupported(false); return; }
    const r: SR = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.lang = "en-US";
    let finalTxt = "";
    r.onresult = (e: any) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalTxt += res[0].transcript + " ";
        else live += res[0].transcript;
      }
      setTranscript(finalTxt.trim());
      setInterim(live);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recRef.current = r;
    return () => { try { r.stop(); } catch {} };
  }, []);

  function startMeter(stream: MediaStream) {
    const AC = (window.AudioContext || (window as any).webkitAudioContext);
    const ctx = new AC();
    audioCtxRef.current = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 256;
    src.connect(an);
    analyserRef.current = an;
    const buf = new Uint8Array(an.frequencyBinCount);
    const tick = () => {
      an.getByteFrequencyData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      const avg = sum / buf.length / 255;
      setLevel(Math.min(1, avg * 2.2));
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  }
  function stopMeter() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    analyserRef.current?.disconnect();
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLevel(0);
  }

  async function start() {
    if (!recRef.current) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = s;
      startMeter(s);
    } catch { /* mic denied — still allow speech-rec */ }
    setTranscript("");
    setInterim("");
    try { recRef.current.start(); setListening(true); } catch {}
  }

  function buildSearchFor(it: Intent, text: string) {
    if (it.route === "/ask") return { q: text, ramble: "1" };
    if (it.route === "/schedule") {
      const s = extractSlots(text);
      return {
        ...(s.date ? { date: s.date } : {}),
        ...(s.slot ? { slot: s.slot } : {}),
        ...(s.specialty ? { specialty: s.specialty } : {}),
        ...(s.reason ? { reason: s.reason } : {}),
      };
    }
    if (it.route === "/check-in") return { text };
    if (it.route === "/record") return { text };
    return {};
  }

  async function stopAndInterpret() {
    try { recRef.current?.stop(); } catch {}
    stopMeter();
    setListening(false);
    const text = (transcript + " " + interim).trim();
    if (!text) return;
    setThinking(true);
    try {
      const res = await interpret({ data: { transcript: text } });
      setProposal(res);
      setSkipped(new Set());
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't interpret that");
    } finally {
      setThinking(false);
    }
  }

  async function confirmAll() {
    if (!proposal) return;
    const toApply = proposal.actions.filter((_, i) => !skipped.has(i));
    if (toApply.length === 0) {
      setProposal(null);
      setTranscript("");
      setInterim("");
      return;
    }
    setApplying(true);
    try {
      const { results } = await apply({ data: { actions: toApply } });
      const okCount = results.filter((r) => r.ok && r.type !== "ask").length;
      const errCount = results.filter((r) => !r.ok).length;
      if (errCount) toast.error(`${errCount} action(s) failed`);
      if (okCount) toast.success(`Updated ${okCount} item${okCount === 1 ? "" : "s"}`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["conditions"] }),
        qc.invalidateQueries({ queryKey: ["activities"] }),
        qc.invalidateQueries({ queryKey: ["appointments"] }),
        qc.invalidateQueries({ queryKey: ["visits"] }),
      ]);
      // Route to the most relevant page
      const primary = toApply[0];
      const dest =
        primary?.type === "schedule_appointment" ? "/visits" :
        primary?.type === "log_visit" ? "/visits" :
        primary?.type === "add_medication" ? "/health" :
        primary?.type === "add_condition" || primary?.type === "update_condition" ? "/conditions" :
        primary?.type === "log_checkin" ? "/check-in" :
        primary?.type === "ask" ? "/ask" : "/home";
      const search = primary?.type === "ask" && primary.question ? { q: primary.question, ramble: "1" } : {};
      nav({ to: dest as any, search: search as any });
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't apply changes");
    } finally {
      setApplying(false);
    }
  }

  function resetProposal() {
    setProposal(null);
    setTranscript("");
    setInterim("");
  }

  useEffect(() => () => { stopMeter(); }, []);

  return (
    <div
      className="relative min-h-[calc(100vh-3.5rem)] overflow-hidden flex flex-col"
      style={{ background: "var(--gradient-hero), var(--gradient-aurora)" }}
    >
      <div className="px-6 pt-6 pb-2 relative animate-fade-up">
        <p className="text-micro text-gradient-emerald">Ramble</p>
        <h1 className="text-display text-dark mt-1">Just talk to me</h1>
        <p className="text-body text-[var(--mid)] mt-1">Tell me about a visit, a new medication, or anything — I'll show you what to confirm.</p>
      </div>

      {proposal ? (
        <ConfirmPanel
          proposal={proposal}
          skipped={skipped}
          setSkipped={setSkipped}
          onConfirm={confirmAll}
          onCancel={resetProposal}
          applying={applying}
        />
      ) : (
      <>
      <div className="flex-1 grid place-items-center px-6 pb-6 relative">
        <div className="relative w-[280px] h-[280px] grid place-items-center">
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background: "radial-gradient(closest-side, rgba(47,163,126,0.35), transparent 70%)",
              transform: `scale(${1 + level * 0.4})`,
              transition: "transform 90ms ease-out",
            }}
          />
          <div
            className="absolute inset-6 rounded-full pointer-events-none"
            style={{
              background: "radial-gradient(closest-side, rgba(201,168,76,0.28), transparent 75%)",
              transform: `scale(${1 + level * 0.25})`,
              transition: "transform 120ms ease-out",
            }}
          />
          <div
            className={cn("absolute inset-8 rounded-full overflow-hidden", listening && "animate-orb-rotate")}
            style={{
              background:
                "conic-gradient(from 0deg, #064e3b 0deg, #0d7a5f 90deg, #2fa37e 180deg, #c9a84c 270deg, #064e3b 360deg)",
              filter: "blur(2px)",
              opacity: 0.85,
            }}
          />
          <div
            className={cn(
              "absolute inset-14 rounded-full glass-dark grid place-items-center text-white",
              listening ? "animate-orb-breathe" : "animate-float-slow",
            )}
            style={{
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.25), inset 0 0 60px rgba(13,122,95,0.7), 0 24px 60px -20px rgba(6,78,59,0.7)",
            }}
          >
            <Sparkles className="size-9 text-[var(--gold-soft)]" />
          </div>

          <button
            type="button"
            onClick={listening ? stopAndInterpret : start}
            aria-label={listening ? "Stop and route" : "Start listening"}
            disabled={thinking}
            className={cn(
              "absolute -bottom-2 size-16 rounded-full text-white grid place-items-center transition-all active:scale-95",
              listening ? "animate-pulse-ring shadow-prestige" : "shadow-hero",
            )}
            style={{ background: listening ? "var(--gradient-gold)" : "var(--gradient-emerald)" }}
          >
            {listening ? <Square className="size-6" /> : <WaveMark />}
          </button>
        </div>
      </div>

      <div className="px-6 pb-3">
        <div className="rounded-[24px] bg-white/85 border border-white/70 shadow-card backdrop-blur p-4 min-h-[88px]">
          <p className="text-micro text-[var(--sage-600)] mb-2">
            {thinking ? "Thinking…" : listening ? "Listening…" : transcript ? "Heard" : "Tap to start"}
          </p>
          {fullText ? (
            <p className="text-body text-dark leading-relaxed">
              <span>{transcript}</span>{" "}
              <span className="text-[var(--mid)] italic">{interim}</span>
            </p>
          ) : (
            <p className="text-body text-[var(--light)]">
              {supported
                ? "Try: \"Just left Dr. Patel — diagnosed ACL tear, prescribed ibuprofen 400mg twice a day for 10 days\"…"
                : "Voice input needs Chrome. Try typing on the Ask page instead."}
            </p>
          )}
        </div>
      </div>

      {/* Slot chips for schedule */}
      {intent.useSlots && (slots.date || slots.slot || slots.specialty) && (
        <div className="px-6 pb-3 animate-fade-up">
          <div className="flex flex-wrap gap-1.5">
            {slots.date && <SlotChip label="Date" value={slots.date} />}
            {slots.slot && <SlotChip label="Time" value={slots.slot} />}
            {slots.specialty && <SlotChip label="Specialty" value={slots.specialty.replace(/_/g, " ")} />}
          </div>
        </div>
      )}

      {keywords.length > 0 && !thinking && (
        <div className="px-6 pb-3 animate-fade-up">
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((k) => (
              <span
                key={k}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[var(--sage-100)] text-[var(--sage-600)] border border-[var(--sage-200)]"
              >
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="px-6 pb-8">
        <button
          type="button"
          onClick={stopAndInterpret}
          disabled={!fullText || thinking}
          className={cn(
            "w-full rounded-[22px] text-white py-4 px-5 flex items-center gap-3 press shadow-hero disabled:opacity-40 disabled:shadow-card",
          )}
          style={{ background: fullText ? "var(--gradient-emerald)" : "var(--sage-300)" }}
        >
          <span className="size-9 rounded-full bg-white/15 grid place-items-center">
            {thinking ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
          </span>
          <span className="flex-1 text-left">
            <span className="block text-[11px] uppercase tracking-wider text-white/70">{listening ? "Stop & review" : thinking ? "Reading your ramble" : "Review what Sage heard"}</span>
            <span className="block text-h3 text-white">{thinking ? "Just a sec…" : "Confirm actions"}</span>
          </span>
        </button>
      </div>
      </>
      )}
    </div>
  );
}

function ConfirmPanel({
  proposal,
  skipped,
  setSkipped,
  onConfirm,
  onCancel,
  applying,
}: {
  proposal: { actions: RambleAction[]; reply: string };
  skipped: Set<number>;
  setSkipped: (s: Set<number>) => void;
  onConfirm: () => void;
  onCancel: () => void;
  applying: boolean;
}) {
  function toggle(i: number) {
    const next = new Set(skipped);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setSkipped(next);
  }
  const accepted = proposal.actions.length - skipped.size;
  return (
    <div className="flex-1 flex flex-col px-6 pb-8 pt-2 animate-fade-up">
      <div className="rounded-[20px] bg-white/85 border border-white/70 shadow-card backdrop-blur p-4 mb-3">
        <p className="text-micro text-[var(--sage-600)] mb-1">Sage heard</p>
        <p className="text-body text-dark">{proposal.reply}</p>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto">
        {proposal.actions.length === 0 && (
          <div className="rounded-[16px] bg-white/85 border border-white/70 p-4 text-body text-[var(--mid)]">
            Nothing actionable yet. Try again with a bit more detail.
          </div>
        )}
        {proposal.actions.map((a, i) => (
          <ActionCard key={i} action={a} skipped={skipped.has(i)} onToggle={() => toggle(i)} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 pt-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={applying}
          className="rounded-[16px] py-3 bg-white/80 border border-white/70 text-[var(--mid)] text-small font-medium press"
        >
          Start over
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={applying || accepted === 0}
          className="rounded-[16px] py-3 text-white text-small font-semibold press shadow-hero disabled:opacity-40 disabled:shadow-card"
          style={{ background: "var(--gradient-emerald)" }}
        >
          {applying ? "Saving…" : `Confirm ${accepted}`}
        </button>
      </div>
    </div>
  );
}

function ActionCard({ action, skipped, onToggle }: { action: RambleAction; skipped: boolean; onToggle: () => void }) {
  const tag = LABEL[action.type] ?? "Action";
  const details = describe(action);
  return (
    <div
      className={cn(
        "rounded-[16px] border p-3 flex items-start gap-3 transition",
        skipped
          ? "bg-white/50 border-white/40 opacity-60"
          : "bg-white/90 border-white/70 shadow-card",
      )}
    >
      <div className="flex-1 min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-[var(--sage-600)] font-semibold">{tag}</p>
        <p className="text-body text-dark font-medium leading-snug">{action.summary}</p>
        {details && <p className="text-small text-[var(--mid)] mt-1 leading-snug">{details}</p>}
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-label={skipped ? "Include" : "Skip"}
        className={cn(
          "size-9 rounded-full grid place-items-center shrink-0 transition",
          skipped
            ? "bg-[var(--sage-100)] text-[var(--sage-600)]"
            : "bg-[var(--sage-500)] text-white",
        )}
      >
        {skipped ? <X className="size-4" /> : <Check className="size-4" />}
      </button>
    </div>
  );
}

const LABEL: Record<RambleAction["type"], string> = {
  schedule_appointment: "Schedule",
  log_visit: "Log visit",
  add_medication: "Add medication",
  add_condition: "Add condition",
  update_condition: "Update condition",
  log_checkin: "Check-in",
  ask: "Ask Sage",
};

function describe(a: RambleAction): string {
  const bits: string[] = [];
  if (a.type === "schedule_appointment") {
    if (a.specialty) bits.push(a.specialty.replace(/_/g, " "));
    if (a.date) bits.push(a.date);
    if (a.time_slot) bits.push(a.time_slot);
    if (a.consultation_type) bits.push(a.consultation_type === "video" ? "video" : "in-clinic");
  } else if (a.type === "log_visit") {
    if (a.doctor_name) bits.push(a.doctor_name);
    if (a.specialty) bits.push(a.specialty);
    if (a.date) bits.push(a.date);
    if (a.condition_label) bits.push(`re: ${a.condition_label}`);
  } else if (a.type === "add_medication") {
    if (a.medication_name) bits.push(a.medication_name);
    if (a.dosage) bits.push(a.dosage);
    if (a.times_per_day) bits.push(`${a.times_per_day}x/day`);
    if (a.duration_days) bits.push(`${a.duration_days}d`);
  } else if (a.type === "add_condition") {
    if (a.condition_label || a.condition_type) bits.push(a.condition_label ?? a.condition_type!);
    if (a.diagnosis_date) bits.push(`dx ${a.diagnosis_date}`);
  } else if (a.type === "update_condition") {
    if (a.condition_label) bits.push(a.condition_label);
    if (a.status) bits.push(a.status);
    if (a.doctor_name) bits.push(a.doctor_name);
  }
  return bits.join(" · ");
}

function SlotChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-[var(--sage-300)] text-[var(--sage-600)] shadow-card">
      <span className="text-[var(--mid)] uppercase tracking-wider">{label}</span>
      <span className="capitalize text-dark">{value}</span>
    </span>
  );
}

function WaveMark() {
  const bars = [38, 64, 90, 64, 38];
  return (
    <svg viewBox="0 0 48 48" className="size-7" aria-hidden>
      {bars.map((h, i) => {
        const x = 8 + i * 7;
        const y = (48 - (h * 40) / 100) / 2;
        const height = (h * 40) / 100;
        return <rect key={i} x={x} y={y} width={4} height={height} rx={2} fill="currentColor" />;
      })}
    </svg>
  );
}
