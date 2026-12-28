import { useEffect, useMemo } from "react";
import { Flame } from "lucide-react";
import { BranchArc } from "@/components/botanical";

const MILESTONES: Record<number, { msg: string; emoji: string }> = {
  1: { msg: "First check-in!", emoji: "🌱" },
  3: { msg: "3 days strong", emoji: "💪" },
  7: { msg: "One week!", emoji: "🔥" },
  14: { msg: "Two weeks", emoji: "🏆" },
  30: { msg: "30 days! Legend", emoji: "🌟" },
};

const CONFETTI_COLORS = ["#7C9E6E", "#E8A930", "#FEFCF8", "#BDD4B5", "#D4843A"];

export function CelebrationOverlay({ day, onDone }: { day: number; onDone: () => void }) {
  const milestone = MILESTONES[day] ?? { msg: `Day ${day}`, emoji: "✓" };
  const isBig = [7, 14, 30].includes(day);

  useEffect(() => {
    const t = setTimeout(onDone, 2800);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter") onDone(); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
  }, [onDone]);

  const particles = useMemo(
    () =>
      Array.from({ length: isBig ? 50 : 25 }).map((_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        duration: 1.8 + Math.random() * 1.4,
        size: 6 + Math.random() * 6,
      })),
    [isBig]
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Check-in complete" tabIndex={-1} className="fixed inset-0 z-[60] bg-[var(--off-white)] grid place-items-center overflow-hidden cursor-pointer" onClick={onDone}>
      <BranchArc className="absolute top-0 left-1/2 -translate-x-1/2 w-[420px] text-[var(--sage-200)] opacity-70" />

      {particles.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            animation: `confetti-fall ${p.duration}s ${p.delay}s linear forwards`,
          }}
        />
      ))}

      <div className="relative text-center animate-pop-in z-10 px-6">
        <div className={`size-24 mx-auto rounded-full bg-white shadow-modal grid place-items-center mb-6 ${isBig ? "animate-streak-glow" : ""}`}>
          <Flame className="size-12 text-[var(--streak-gold)]" />
        </div>
        <p className="font-mono text-[48px] font-bold text-dark leading-none">Day {day}</p>
        <p className="text-h1 text-dark mt-4">{milestone.msg} {milestone.emoji}</p>
        <p className="text-body text-[var(--mid)] mt-2">Check-in complete</p>
      </div>
    </div>
  );
}
