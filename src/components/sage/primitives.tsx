import { type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { SageLeaf } from "@/components/botanical";

/* ─────────── Logo ─────────── */
export function SageWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <SageLeaf className="size-5 text-[var(--sage-500)]" />
      <span className="text-h2 text-dark" style={{ fontWeight: 700, letterSpacing: "-0.3px" }}>Sage</span>
    </span>
  );
}

/* ─────────── Button ─────────── */
type Variant = "primary" | "secondary" | "ghost" | "danger";
export function SageButton({
  variant = "primary",
  className,
  type,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold text-[15px] press disabled:opacity-40 disabled:pointer-events-none select-none";
  const v: Record<Variant, string> = {
    primary:
      "text-white px-6 py-3.5 bg-[image:var(--gradient-sage)] shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_8px_20px_-8px_rgba(124,158,110,0.6)] hover:brightness-[1.03]",
    secondary:
      "bg-[var(--card-white)] border-[1.5px] border-[var(--sage-500)] text-[var(--sage-500)] px-6 py-3 shadow-card hover:bg-[var(--sage-100)]",
    ghost:
      "bg-transparent text-[var(--mid)] px-4 py-2 hover:bg-[var(--sage-100)]",
    danger:
      "bg-[var(--alert-red)] text-white px-6 py-3.5 shadow-[0_8px_20px_-8px_rgba(217,92,74,0.6)] hover:brightness-[1.03]",
  };
  return <button type={type ?? "button"} className={cn(base, v[variant], className)} {...props}>{children}</button>;
}

/* ─────────── Card ─────────── */
export function SageCard({ className, children, ...props }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "relative bg-[var(--card-white)] border border-[var(--border)] rounded-[20px] p-5 shadow-card overflow-hidden",
        className
      )}
      {...props}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/70" />
      {children}
    </div>
  );
}

export function TintedCard({
  tint = "sage",
  className,
  children,
}: {
  tint?: "sage" | "amber" | "red" | "green";
  className?: string;
  children: ReactNode;
}) {
  const tintMap = {
    sage: "bg-[var(--sage-100)] border-l-[3px] border-l-[var(--sage-500)]",
    amber: "bg-[var(--alert-amber-bg)] border-l-[3px] border-l-[var(--alert-amber)]",
    red: "bg-[var(--alert-red-bg)] border-l-[3px] border-l-[var(--alert-red)]",
    green: "bg-[var(--alert-green-bg)] border-l-[3px] border-l-[var(--sage-500)]",
  };
  return <div className={cn("rounded-[18px] p-4 shadow-card", tintMap[tint], className)}>{children}</div>;
}

/* ─────────── Status pill ─────────── */
export function StatusPill({ status }: { status: "stable" | "attention" | "alert" | "confirmed" }) {
  const map = {
    stable: "bg-[var(--sage-200)] text-[var(--sage-500)]",
    confirmed: "bg-[var(--sage-200)] text-[var(--sage-500)]",
    attention: "bg-[var(--alert-amber-bg)] text-[var(--alert-amber)]",
    alert: "bg-[var(--alert-red-bg)] text-[var(--alert-red)]",
  } as const;
  const label = { stable: "Stable", attention: "Needs Attention", alert: "Alert", confirmed: "Confirmed" }[status];
  return <span className={cn("inline-flex items-center text-[11px] font-medium uppercase tracking-[0.5px] px-2.5 py-1 rounded-full", map[status])}>{label}</span>;
}

/* ─────────── Emoji scale 1–5 ─────────── */
const EMOJIS = ["😞", "😕", "😐", "🙂", "😄"];
export function EmojiScale({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-between items-center">
      {EMOJIS.map((e, i) => {
        const v = i + 1;
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            className={cn(
              "grid place-items-center transition-all",
              active ? "size-12 text-[40px] bg-[var(--sage-200)] rounded-full scale-110" : "size-10 text-[28px] grayscale opacity-60 hover:opacity-90"
            )}
            aria-label={`Mood ${v}`}
          >
            {e}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────── Pain slider 1–10 ─────────── */
export function PainSlider({ value, onChange, min = 0, max = 10 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="relative h-6 flex items-center">
        <div className="absolute inset-x-0 h-[6px] rounded-full bg-[var(--sage-300)]" />
        <div className="absolute h-[6px] rounded-full bg-[var(--sage-500)]" style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="absolute inset-0 w-full opacity-0 cursor-pointer"
        />
        <div
          className="absolute size-6 rounded-full bg-white border-2 border-[var(--sage-500)] shadow-card pointer-events-none"
          style={{ left: `calc(${pct}% - 12px)` }}
        />
      </div>
      <div className="flex justify-between mt-2 text-small text-[var(--mid)]">
        <span>{min === 0 ? "No pain" : min}</span>
        <span className="font-mono text-dark">{value}/{max}</span>
        <span>Severe</span>
      </div>
    </div>
  );
}

/* ─────────── Toggle ─────────── */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "relative w-12 h-7 rounded-full transition shrink-0",
        checked ? "bg-[var(--sage-500)]" : "bg-[var(--border)]"
      )}
      aria-pressed={checked}
      aria-label={label}
    >
      <span
        className={cn(
          "absolute top-0.5 size-6 rounded-full bg-white shadow-card transition-all",
          checked ? "left-[22px]" : "left-0.5"
        )}
      />
    </button>
  );
}

/* ─────────── Chip selector ─────────── */
export function Chip({
  selected,
  children,
  onClick,
  className,
}: {
  selected?: boolean;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3.5 py-2 text-[13px] border transition whitespace-nowrap",
        selected
          ? "bg-[var(--sage-100)] border-[var(--sage-500)] text-[var(--sage-500)] font-medium"
          : "bg-[var(--sage-100)] border-transparent text-[var(--sage-700)] hover:border-[var(--sage-300)]",
        className
      )}
    >
      {children}
    </button>
  );
}

/* ─────────── Input ─────────── */
export function SageInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3.5 text-body text-dark placeholder:text-[var(--light)]",
        "focus:outline-none focus:border-[var(--sage-500)] focus:ring-[3px] focus:ring-[var(--sage-500)]/15 transition",
        className
      )}
      {...props}
    />
  );
}

/* ─────────── Stepper ─────────── */
export function Stepper({ value, onChange, min = 0, max = 20 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="inline-flex items-center gap-3 bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-full px-2 py-1.5">
      <button type="button" aria-label="Decrease" onClick={() => onChange(Math.max(min, value - 1))} className="size-8 rounded-full bg-[var(--sage-100)] text-[var(--sage-500)] grid place-items-center font-bold">−</button>
      <span className="font-mono text-lg w-8 text-center" aria-live="polite">{value}</span>
      <button type="button" aria-label="Increase" onClick={() => onChange(Math.min(max, value + 1))} className="size-8 rounded-full bg-[var(--sage-100)] text-[var(--sage-500)] grid place-items-center font-bold">+</button>
    </div>
  );
}

/* ─────────── Skeleton ─────────── */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("bg-[var(--sage-100)] rounded-[12px] animate-pulse", className)} />;
}

/* ─────────── Progress ring ─────────── */
export function ProgressRing({ progress, size = 56, label }: { progress: number; size?: number; label?: ReactNode }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const dash = (progress / 100) * c;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--sage-200)" strokeWidth={4} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--sage-500)"
          strokeWidth={4}
          fill="none"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-small font-mono text-dark">{label}</div>
    </div>
  );
}

/* ─────────── Streak widget ─────────── */
import { Flame } from "lucide-react";
export function StreakWidget({ days }: { days: number }) {
  if (!days) {
    return (
      <div
        className="flex items-center gap-3 rounded-[18px] px-4 py-3.5 border shadow-card"
        style={{ background: "var(--gradient-streak)", borderColor: "rgba(232,169,48,0.3)" }}
      >
        <Flame className="size-7 text-[var(--light)]" />
        <span className="text-h3 text-[var(--mid)]">Start your streak today</span>
      </div>
    );
  }
  const onFire = days >= 14;
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[18px] px-4 py-3.5 border shadow-card",
        days >= 30 && "animate-streak-glow"
      )}
      style={{ background: "var(--gradient-streak)", borderColor: "rgba(232,169,48,0.3)" }}
    >
      <Flame className="size-7 text-[var(--streak-gold)] drop-shadow-[0_0_8px_var(--streak-glow)]" />
      <div className="flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[28px] font-bold text-dark leading-none">{days}</span>
          <span className="text-small text-[var(--mid)]">day streak</span>
        </div>
      </div>
      {onFire && (
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--streak-gold)] text-white shadow-[0_4px_12px_-4px_rgba(232,169,48,0.6)]">
          {days >= 30 ? "Legend 🌟" : "On fire 🔥"}
        </span>
      )}
    </div>
  );
}

/* ─────────── Section header ─────────── */
export function Eyebrow({ children, tone = "sage" }: { children: ReactNode; tone?: "sage" | "amber" | "red" }) {
  const tones = {
    sage: "text-[var(--sage-500)]",
    amber: "text-[var(--alert-amber)]",
    red: "text-[var(--alert-red)]",
  };
  return <p className={cn("text-micro", tones[tone])}>{children}</p>;
}
