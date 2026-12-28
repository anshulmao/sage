import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/dashboard.functions";
import { SageFAB } from "@/components/sage/FAB";
import { ConditionCard } from "@/components/sage/ConditionCard";
import { CornerFrond } from "@/components/botanical";
import { ChevronLeft, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/conditions")({
  head: () => ({ meta: [{ title: "My Conditions — Sage" }] }),
  component: ConditionsPage,
});

function ConditionsPage() {
  const fetch = useServerFn(getDashboard);
  const nav = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: () => fetch() });

  const conditions = data?.conditions ?? [];
  const medications = data?.medications ?? [];
  const visits = data?.visits ?? [];
  const nextAppointment = data?.nextAppointment ?? null;

  return (
    <div
      className="relative px-5 pt-3 pb-32 min-h-[calc(100vh-3.5rem)]"
      style={{ background: "var(--gradient-hero), var(--gradient-aurora)" }}
    >
      <CornerFrond className="absolute top-2 right-2 w-[140px] text-[var(--sage-200)] opacity-40 pointer-events-none" />

      <div className="flex items-center gap-1 mb-4 relative">
        <button
          type="button"
          onClick={() => nav({ to: "/home" })}
          aria-label="Back"
          className="size-10 grid place-items-center -ml-2 rounded-full hover:bg-[var(--sage-100)]"
        >
          <ChevronLeft className="size-5 text-[var(--dark)]" />
        </button>
      </div>

      <div className="relative mb-5 animate-fade-up">
        <p className="text-micro text-[var(--sage-500)]">Care log</p>
        <h1 className="text-display text-dark mt-1">My Conditions</h1>
        <p className="text-body text-[var(--mid)] mt-1">Everything Sage tracks for you, in one place.</p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          <div className="h-32 rounded-[24px] bg-[var(--sage-100)] animate-pulse" />
          <div className="h-32 rounded-[24px] bg-[var(--sage-100)] animate-pulse" />
        </div>
      )}

      {!isLoading && conditions.length === 0 && (
        <div className="rounded-[24px] bg-white border border-[var(--border)] shadow-card p-8 text-center space-y-3">
          <p className="text-h2 text-dark">No conditions tracked yet</p>
          <p className="text-body text-[var(--mid)]">Add a condition during onboarding or from your check-ins.</p>
          <button
            onClick={() => nav({ to: "/onboarding" })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white text-[13px] font-semibold shadow-card"
            style={{ background: "var(--gradient-emerald)" }}
          >
            <Plus className="size-3.5" /> Add a condition
          </button>
        </div>
      )}

      <div className="space-y-3 stagger">
        {conditions.map((c: any) => (
          <ConditionCard
            key={c.id}
            condition={c}
            medications={medications}
            visits={visits}
            nextAppointment={nextAppointment}
          />
        ))}
      </div>

      <SageFAB />
    </div>
  );
}
