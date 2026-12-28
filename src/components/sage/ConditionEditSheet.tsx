import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { X, Plus, Paperclip } from "lucide-react";
import { SageButton, SageInput, Eyebrow } from "@/components/sage/primitives";
import { updateCondition, addConditionMilestone, attachVisitToCondition } from "@/lib/conditions.functions";

export function ConditionEditSheet({
  condition,
  visits,
  onClose,
}: {
  condition: any;
  visits: any[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateCondition);
  const addMs = useServerFn(addConditionMilestone);
  const attachFn = useServerFn(attachVisitToCondition);

  const [label, setLabel] = useState(condition.label ?? "");
  const [diagnosisDate, setDiagnosisDate] = useState(condition.diagnosis_date ?? "");
  const [status, setStatus] = useState<string>(condition.status ?? "active");
  const [notes, setNotes] = useState(condition.notes ?? "");
  const [doctor, setDoctor] = useState("");
  const [specialty, setSpecialty] = useState("");

  const [msDate, setMsDate] = useState(new Date().toISOString().slice(0, 10));
  const [msTitle, setMsTitle] = useState("");
  const [msNotes, setMsNotes] = useState("");

  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await updateFn({ data: {
        id: condition.id,
        label: label || null,
        diagnosis_date: diagnosisDate || null,
        status: status as any,
        notes: notes || null,
        doctor_name: doctor || undefined,
        specialty: specialty || undefined,
      } });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Condition updated");
      onClose();
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  async function addMilestone() {
    if (!msTitle.trim()) return toast.error("Add a milestone title");
    try {
      await addMs({ data: {
        condition_id: condition.id,
        occurred_at: msDate,
        title: msTitle.trim(),
        notes: msNotes || undefined,
      } });
      setMsTitle(""); setMsNotes("");
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      await qc.invalidateQueries({ queryKey: ["milestones", condition.id] });
      toast.success("Milestone added");
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't add milestone");
    }
  }

  async function attach(visitId: string) {
    try {
      await attachFn({ data: { visit_id: visitId, condition_id: condition.id } });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      await qc.invalidateQueries({ queryKey: ["milestones", condition.id] });
      toast.success("Visit attached");
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't attach");
    }
  }

  const unattached = visits.filter((v) => !v.condition_id);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-[rgba(28,35,23,0.5)] animate-fade-up" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[var(--card-white)] rounded-t-[24px] sm:rounded-[24px] p-5 space-y-5 animate-fade-up shadow-modal">
        <div className="flex items-center justify-between">
          <h2 className="text-h2 text-dark">Edit condition</h2>
          <button onClick={onClose} className="size-9 rounded-full grid place-items-center hover:bg-[var(--sage-100)]" aria-label="Close">
            <X className="size-4 text-[var(--mid)]" />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block">
            <Eyebrow>Label</Eyebrow>
            <div className="mt-1.5"><SageInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Type 2 Diabetes" /></div>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <Eyebrow>Diagnosed</Eyebrow>
              <div className="mt-1.5"><SageInput type="date" value={diagnosisDate} onChange={(e) => setDiagnosisDate(e.target.value)} /></div>
            </label>
            <label className="block">
              <Eyebrow>Status</Eyebrow>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3.5 text-body text-dark focus:outline-none focus:border-[var(--sage-500)]"
              >
                <option value="active">Active</option>
                <option value="monitoring">Monitoring</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
          </div>
          <label className="block">
            <Eyebrow>Notes</Eyebrow>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="mt-1.5 w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3 text-body text-dark focus:outline-none focus:border-[var(--sage-500)]"
            />
          </label>

          <div className="rounded-[16px] bg-[var(--sage-100)] p-4 space-y-2">
            <Eyebrow>Assign doctor</Eyebrow>
            <SageInput value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Dr. Lee" />
            <SageInput value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Endocrinology" />
            <p className="text-micro text-[var(--mid)]">Leave blank to keep existing doctor.</p>
          </div>
        </div>

        <div className="rounded-[16px] border border-[var(--border)] p-4 space-y-3">
          <Eyebrow>Add timeline milestone</Eyebrow>
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <SageInput type="date" value={msDate} onChange={(e) => setMsDate(e.target.value)} />
            <SageInput value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="e.g. Started physiotherapy" />
          </div>
          <SageInput value={msNotes} onChange={(e) => setMsNotes(e.target.value)} placeholder="Optional notes" />
          <SageButton variant="secondary" onClick={addMilestone} className="w-full">
            <Plus className="size-4" /> Add milestone
          </SageButton>
        </div>

        <div className="rounded-[16px] border border-[var(--border)] p-4 space-y-3">
          <Eyebrow>Attach a recent visit</Eyebrow>
          {unattached.length === 0 ? (
            <p className="text-small text-[var(--mid)]">No unattached visits yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {unattached.slice(0, 8).map((v) => (
                <button
                  key={v.id}
                  onClick={() => attach(v.id)}
                  className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[var(--off-white)] hover:bg-[var(--sage-100)] transition"
                >
                  <Paperclip className="size-3.5 text-[var(--sage-500)] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-small text-dark truncate">
                      {v.doctor_name ?? "Doctor"} · {v.specialty ?? "Visit"}
                    </p>
                    <p className="text-micro text-[var(--mid)]">{v.visited_at?.slice(0, 10)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 sticky bottom-0 -mx-5 -mb-5 px-5 py-3 bg-[var(--card-white)] border-t border-[var(--border)]">
          <SageButton variant="ghost" onClick={onClose}>Cancel</SageButton>
          <SageButton onClick={save} disabled={saving} className="flex-1">
            {saving ? "Saving…" : "Save changes"}
          </SageButton>
        </div>
      </div>
    </div>
  );
}