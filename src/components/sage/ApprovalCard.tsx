import { Check, X } from "lucide-react";

export type PendingAction = {
  kind: "schedule_appointment" | "log_visit" | "log_condition";
  payload: any;
  summary: string;
};

const KIND_LABEL: Record<PendingAction["kind"], string> = {
  schedule_appointment: "Schedule appointment",
  log_visit: "Log past visit",
  log_condition: "Add condition",
};

export function ApprovalCard({
  action,
  onApprove,
  onDismiss,
  busy,
  done,
}: {
  action: PendingAction;
  onApprove: () => void;
  onDismiss: () => void;
  busy?: boolean;
  done?: "approved" | "dismissed";
}) {
  const fields = Object.entries(action.payload).filter(([, v]) => v !== undefined && v !== null && v !== "");

  return (
    <div className="mt-2 rounded-[14px] border border-[var(--sage-500)]/30 bg-[var(--sage-500)]/5 p-3">
      <p className="text-micro uppercase tracking-wide text-[var(--sage-500)] font-medium mb-1">
        {KIND_LABEL[action.kind]} · needs approval
      </p>
      <p className="text-small text-dark mb-2">{action.summary}</p>
      <div className="space-y-0.5 mb-3">
        {fields.map(([k, v]) => (
          <div key={k} className="text-micro text-[var(--mid)]">
            <span className="text-[var(--light)]">{k.replace(/_/g, " ")}:</span> {String(v)}
          </div>
        ))}
      </div>
      {done === "approved" ? (
        <p className="text-small text-[var(--sage-500)] font-medium">✓ Approved</p>
      ) : done === "dismissed" ? (
        <p className="text-small text-[var(--mid)]">Dismissed</p>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={onApprove}
            disabled={busy}
            className="flex-1 h-9 rounded-full bg-[var(--sage-500)] text-white text-small font-medium grid place-items-center disabled:opacity-50 active:scale-95 transition"
          >
            <span className="inline-flex items-center gap-1.5"><Check className="size-4" /> Approve</span>
          </button>
          <button
            onClick={onDismiss}
            disabled={busy}
            className="h-9 px-4 rounded-full border border-[var(--border)] text-small text-[var(--mid)] disabled:opacity-50 active:scale-95 transition"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
