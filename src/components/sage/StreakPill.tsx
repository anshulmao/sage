import { useEffect, useState } from "react";
import { Flame, X } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "sage:streak-pill-state"; // "hidden" | "pill" | "expanded"
type State = "hidden" | "pill" | "expanded";

export function StreakPill({ days }: { days: number }) {
  const [state, setState] = useState<State>("pill");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as State | null;
      if (saved === "hidden" || saved === "pill" || saved === "expanded") {
        setState(saved);
      } else {
        // First visit: open expanded once so users see what it is
        setState("expanded");
        localStorage.setItem(STORAGE_KEY, "pill");
      }
    } catch {}
  }, []);

  function persist(next: State) {
    setState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  }

  const tone =
    days >= 30 ? "Legend status" :
    days >= 14 ? "You're on fire" :
    days >= 7 ? "One full week" :
    days >= 1 ? "Keep it going" :
    "Start your streak today";

  // Fully hidden — tiny floating flame to bring it back
  if (state === "hidden") {
    return (
      <button
        type="button"
        onClick={() => persist("pill")}
        aria-label="Show streak"
        className="size-7 rounded-full grid place-items-center bg-white/20 text-white/90 backdrop-blur hover:bg-white/30 press"
      >
        <Flame className="size-3.5" />
      </button>
    );
  }

  // Compact pill
  if (state === "pill") {
    return (
      <button
        type="button"
        onClick={() => persist("expanded")}
        aria-expanded={false}
        className="group inline-flex items-center gap-1.5 pl-2 pr-3 py-1 rounded-full text-[12px] font-semibold bg-white/95 text-dark shadow-card press"
      >
        <span
          className="size-5 rounded-full grid place-items-center text-white"
          style={{ background: "linear-gradient(135deg, #f59e0b, #ef4444)" }}
        >
          <Flame className="size-3" />
        </span>
        <span className="font-mono">{days}</span>
        <span className="text-[var(--mid)] font-medium">day{days === 1 ? "" : "s"}</span>
      </button>
    );
  }

  // Expanded detail card
  return (
    <div
      className={cn(
        "relative w-full max-w-xs rounded-[18px] p-3 pr-9 shadow-card animate-fade-up overflow-hidden",
      )}
      style={{
        background:
          "linear-gradient(135deg, rgba(255,255,255,0.98), rgba(255,247,237,0.98))",
      }}
    >
      <div
        className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full opacity-30 blur-2xl"
        style={{ background: "radial-gradient(closest-side, #f59e0b, transparent)" }}
      />
      <button
        type="button"
        onClick={() => persist("hidden")}
        aria-label="Hide streak"
        className="absolute top-1.5 right-1.5 size-7 rounded-full grid place-items-center text-[var(--mid)] hover:bg-black/5 press"
      >
        <X className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => persist("pill")}
        aria-label="Collapse streak"
        className="flex items-center gap-3 text-left w-full"
      >
        <span
          className="size-10 rounded-2xl grid place-items-center text-white shrink-0 shadow-[0_6px_16px_-6px_rgba(239,68,68,0.6)]"
          style={{ background: "linear-gradient(135deg, #fbbf24, #f97316, #ef4444)" }}
        >
          <Flame className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline gap-1.5">
            <span className="font-mono text-[22px] font-bold text-dark leading-none">{days}</span>
            <span className="text-small text-[var(--mid)]">day{days === 1 ? "" : "s"} in a row</span>
          </span>
          <span className="block text-[11px] text-[var(--mid)] mt-0.5">{tone}</span>
        </span>
      </button>
    </div>
  );
}