import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getMyProfile, updateProfile } from "@/lib/profile.functions";
import { SageButton, SageInput, SageCard, Eyebrow, Chip } from "@/components/sage/primitives";
import { useAuth } from "@/hooks/use-auth";
import { CornerFrond } from "@/components/botanical";
import { ChevronLeft, LogOut, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Sage" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const nav = useNavigate();
  const { signOut } = useAuth();
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const updateFn = useServerFn(updateProfile);
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const [name, setName] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [sagePrompt, setSagePrompt] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const p = (data as any)?.profile;
    if (p) {
      setName(p.name ?? "");
      setBloodType(p.blood_type ?? "");
      setSagePrompt(p.sage_system_prompt ?? "");
    }
  }, [data]);

  async function save() {
    setSaving(true);
    try {
      await updateFn({ data: {
        name: name || undefined,
        blood_type: bloodType || undefined,
        sage_system_prompt: sagePrompt,
      } });
      await qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Settings saved");
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't save");
    } finally { setSaving(false); }
  }

  return (
    <div className="relative px-5 pt-3 pb-32 min-h-[calc(100vh-3.5rem)]" style={{ background: "var(--gradient-hero), var(--gradient-aurora)" }}>
      <CornerFrond className="absolute top-2 right-2 w-[140px] text-[var(--sage-200)] opacity-40 pointer-events-none" />

      <div className="flex items-center gap-1 mb-4">
        <button onClick={() => nav({ to: "/home" })} aria-label="Back" className="size-10 grid place-items-center -ml-2 rounded-full hover:bg-[var(--sage-100)]">
          <ChevronLeft className="size-5 text-[var(--dark)]" />
        </button>
      </div>

      <div className="relative mb-5">
        <p className="text-micro text-[var(--sage-500)]">Preferences</p>
        <h1 className="text-display text-dark mt-1">Settings</h1>
      </div>

      <div className="space-y-4">
        <SageCard className="space-y-3">
          <Eyebrow>Profile</Eyebrow>
          <label className="block">
            <span className="text-micro text-[var(--mid)]">Name</span>
            <div className="mt-1"><SageInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
          </label>
          <div>
            <span className="text-micro text-[var(--mid)]">Blood type</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {["A+","A-","B+","B-","O+","O-","AB+","AB-"].map((bt) => (
                <Chip key={bt} selected={bloodType === bt} onClick={() => setBloodType(bloodType === bt ? "" : bt)}>{bt}</Chip>
              ))}
            </div>
          </div>
        </SageCard>

        <SageCard className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--sage-500)]" />
            <Eyebrow>Tell Sage how to reply to you</Eyebrow>
          </div>
          <p className="text-small text-[var(--mid)]">
            Sage will use this as a personal style guide when answering you.
          </p>
          <textarea
            value={sagePrompt}
            onChange={(e) => setSagePrompt(e.target.value)}
            rows={5}
            placeholder="e.g. Be very concise. Always include one practical next step. Use a warm, encouraging tone."
            maxLength={2000}
            className="w-full bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-[12px] px-4 py-3 text-body text-dark placeholder:text-[var(--light)] focus:outline-none focus:border-[var(--sage-500)] focus:ring-[3px] focus:ring-[var(--sage-500)]/15 transition"
          />
          <p className="text-micro text-[var(--mid)] text-right">{sagePrompt.length}/2000</p>
        </SageCard>

        <SageButton onClick={save} disabled={saving} className="w-full">
          {saving ? "Saving…" : "Save changes"}
        </SageButton>

        <SageCard className="!bg-[var(--alert-red-bg)] !border-[var(--alert-red)]/30">
          <button
            onClick={async () => { await signOut(); nav({ to: "/login" }); }}
            className="w-full flex items-center justify-center gap-2 py-2 text-[var(--alert-red)] font-semibold press"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </SageCard>
      </div>
    </div>
  );
}