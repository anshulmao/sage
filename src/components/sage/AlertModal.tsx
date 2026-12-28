import { type ReactNode, useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CornerFrond } from "@/components/botanical";


export function AlertModal({
  open,
  onClose,
  tone = "green",
  eyebrow,
  icon,
  title,
  children,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  tone?: "green" | "red" | "amber";
  eyebrow: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
  dismissible?: boolean;
}) {
  useEffect(() => {
    if (!open || !dismissible) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissible, onClose]);
  if (!open) return null;
  const headerBg = {
    green: "linear-gradient(180deg,#EEF5EA,#E4F0DC)",
    red: "linear-gradient(180deg,#FDF0EE,#FAE4E0)",
    amber: "linear-gradient(180deg,#FDF6EE,#FAF0E0)",
  }[tone];
  const iconBg = {
    green: "bg-white text-[var(--sage-500)]",
    red: "bg-white text-[var(--alert-red)]",
    amber: "bg-white text-[var(--alert-amber)]",
  }[tone];
  const eyebrowTone = {
    green: "text-[var(--sage-500)]",
    red: "text-[var(--alert-red)]",
    amber: "text-[var(--alert-amber)]",
  }[tone];
  const frondColor = {
    green: "text-[var(--sage-300)]",
    red: "text-[var(--alert-red)]/30",
    amber: "text-[var(--alert-amber)]/30",
  }[tone];

  return (
    <div className="fixed inset-0 z-[70] flex items-end" onClick={dismissible ? onClose : undefined}>
      <div className="absolute inset-0 bg-[rgba(28,35,23,0.5)] animate-fade-up" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alert-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg mx-auto bg-[var(--card-white)] rounded-t-[24px] shadow-alert animate-pop-in overflow-hidden"
      >
        <div className="relative h-[200px] grid place-items-center" style={{ background: headerBg }}>
          <CornerFrond className={cn("absolute bottom-0 left-0 w-[200px] opacity-50", frondColor)} aria-hidden="true" />
          <div className={cn("size-[110px] rounded-full grid place-items-center shadow-card", iconBg, tone === "red" && "animate-pulse-soft")}>
            {icon}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 min-w-11 min-h-11 size-11 rounded-full bg-white/70 grid place-items-center text-[var(--mid)] hover:bg-white"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="p-6 pb-8 space-y-5">
          <div>
            <p className={cn("text-micro", eyebrowTone)}>{eyebrow}</p>
            <h2 id="alert-modal-title" className="text-display text-dark mt-2 leading-tight">{title}</h2>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
