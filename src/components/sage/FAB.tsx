import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { Plus, X, Stethoscope, CalendarPlus, MessageCircle, ClipboardCheck, Waves } from "lucide-react";
import { cn } from "@/lib/utils";

type Item = {
  key: string;
  label: string;
  to: string;
  search?: Record<string, string>;
  icon: React.ComponentType<{ className?: string }>;
  emphasis?: boolean;
};

// Ordered ring — visually a 5-slot carousel; 3 visible + 2 blurred on the sides
const ITEMS: Item[] = [
  { key: "schedule",  label: "Schedule",  to: "/schedule",  icon: CalendarPlus  },
  { key: "logvisit",  label: "Log Visit", to: "/record",    icon: Stethoscope   },
  { key: "checkin",   label: "Check-In",  to: "/check-in",  icon: ClipboardCheck, emphasis: true },
  { key: "ramble",    label: "Ramble",    to: "/ramble",    icon: Waves         },
  { key: "ask",       label: "Ask",       to: "/ask",       icon: MessageCircle },
];

// Arc geometry — slot offsets relative to the focused (center) item
const SLOT_ANGLES = [-72, -36, 0, 36, 72]; // degrees, 0 = straight up from FAB
const VISIBLE_RADIUS = 116;                 // px from FAB center
const SIDE_RADIUS    = 132;                 // outer (blurred) slots float a touch further
const DRAG_THRESHOLD = 8;
const STEP_PX        = 56;                  // horizontal px per rotation step

function mod(n: number, m: number) { return ((n % m) + m) % m; }
function polar(angleDeg: number, r: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180; // 0° = straight up
  return { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
}

export function SageFAB() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  // index of the focused item within ITEMS (center slot)
  const defaultIdx = ITEMS.findIndex((i) => i.emphasis);
  const [focusIdx, setFocusIdx] = useState(defaultIdx >= 0 ? defaultIdx : 0);
  const fabRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ startX: number; startY: number; baseIdx: number; moved: boolean } | null>(null);
  const openedAt = useRef<number | null>(null);

  const close = useCallback(() => setOpen(false), []);
  const goTo = useCallback((it: Item) => {
    setOpen(false);
    if (it.search) nav({ to: it.to, search: it.search } as any);
    else nav({ to: it.to });
  }, [nav]);

  // Keyboard nav
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowLeft")  { e.preventDefault(); setFocusIdx((i) => mod(i - 1, ITEMS.length)); }
      if (e.key === "ArrowRight") { e.preventDefault(); setFocusIdx((i) => mod(i + 1, ITEMS.length)); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo(ITEMS[focusIdx]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, focusIdx, close, goTo]);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    drag.current = { startX: e.clientX, startY: e.clientY, baseIdx: focusIdx, moved: false };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const s = drag.current; if (!s) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      s.moved = true;
      if (!open) { setOpen(true); openedAt.current = Date.now(); }
    }
    if (!s.moved) return;
    const steps = Math.round(-dx / STEP_PX);
    setFocusIdx(mod(s.baseIdx + steps, ITEMS.length));
  }
  function onPointerUp() {
    const s = drag.current; drag.current = null;
    if (!s) return;
    // Plain tap → toggle open. Drag → just commit rotation, no auto-nav.
    if (!s.moved) {
      setOpen((v) => {
        const next = !v;
        if (next) openedAt.current = Date.now();
        return next;
      });
    }
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={close}
          className="fixed inset-0 z-40 bg-[#03251c]/40 backdrop-blur-[3px] animate-fade-in"
        />
      )}

      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 select-none">
        {/* Carousel arc */}
        <div className="absolute left-1/2 top-1/2 pointer-events-none" aria-hidden={!open}>
          {ITEMS.map((_, i) => {
            // distance from focus along the ring, signed in [-2..2]
            const raw = mod(i - focusIdx + 2, ITEMS.length) - 2;
            // Only show the 5 nearest slots (we have exactly 5 items, so all show)
            const slot = raw; // -2..2
            const slotIndex = slot + 2;
            const isFocused = slot === 0;
            const isAdjacent = Math.abs(slot) === 1;
            const isFar = Math.abs(slot) === 2;
            const angle = SLOT_ANGLES[slotIndex];
            const r = isFar ? SIDE_RADIUS : VISIBLE_RADIUS;
            const { x, y } = polar(angle, r);
            const it = ITEMS[i];
            const Icon = it.icon;

            // Visual scale + opacity + blur according to slot
            const scale = open ? (isFocused ? 1.08 : isAdjacent ? 0.92 : 0.7) : 0.3;
            const opacity = open ? (isFocused ? 1 : isAdjacent ? 0.85 : 0.35) : 0;
            const blur = isFar ? 2.5 : 0;

            return (
              <button
                key={it.key}
                type="button"
                tabIndex={open ? 0 : -1}
                aria-label={it.label}
                onClick={() => { if (!open) return; if (isFocused) goTo(it); else setFocusIdx(i); }}
                style={{
                  transform: open
                    ? `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${scale})`
                    : `translate(-50%, -50%) scale(${scale})`,
                  opacity,
                  filter: `blur(${blur}px)`,
                  transitionProperty: "transform, opacity, filter, background-color",
                  transitionDuration: "380ms",
                  transitionTimingFunction: "var(--ease-spring)",
                  zIndex: 50 - Math.abs(slot),
                  pointerEvents: open ? "auto" : "none",
                }}
                className={cn(
                  "absolute left-0 top-0",
                  "inline-flex items-center gap-2 rounded-full pl-3 pr-4 py-2.5",
                  "border border-white/60",
                  isFocused
                    ? "shadow-prestige text-white px-4 pr-5 py-3"
                    : "shadow-modal bg-white text-dark",
                )}
              >
                {isFocused && (
                  <span
                    className="absolute inset-0 rounded-full -z-10"
                    style={{ background: "var(--gradient-emerald)" }}
                  />
                )}
                <span
                  className={cn(
                    "grid place-items-center rounded-full size-7 shrink-0",
                    isFocused ? "bg-white/15 text-white" : "bg-[var(--sage-100)] text-[var(--sage-600)]",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className={cn("text-[13px] font-semibold whitespace-nowrap font-display", isFocused ? "text-white" : "text-dark")}>
                  {it.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* FAB */}
        <button
          ref={fabRef}
          type="button"
          aria-label="Quick actions"
          aria-expanded={open}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; }}
          className={cn(
            "relative size-[68px] rounded-full text-white grid place-items-center touch-none",
            "transition-all duration-300 active:scale-95",
            open ? "shadow-prestige rotate-45" : "shadow-hero",
          )}
          style={{ background: "var(--gradient-emerald)" }}
        >
          {/* Inner gold ring */}
          <span
            aria-hidden
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              boxShadow: "inset 0 0 0 1.5px rgba(201,168,76,0.55), inset 0 1px 0 rgba(255,255,255,0.3)",
            }}
          />
          {open ? <X className="size-7 relative" /> : <Plus className="size-7 relative" />}
        </button>
      </div>
    </>
  );
}
