import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listActivities } from "@/lib/activities.functions";
import { useState } from "react";
import { CheckInHeatmap } from "@/components/sage/Heatmap";
import { SageCard, Chip, Eyebrow, Skeleton } from "@/components/sage/primitives";
import { BranchArc } from "@/components/botanical";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "My History — Sage" }] }),
  component: History,
});

const TYPES = ["all", "check_in", "visit", "document", "chat", "appointment"];
const ICON: Record<string, string> = { check_in: "🌿", visit: "🏥", document: "📄", chat: "💬", appointment: "📅", insight: "✨" };

function History() {
  const fetch = useServerFn(listActivities);
  const { data: acts, isLoading } = useQuery({ queryKey: ["activities"], queryFn: () => fetch() });
  const [filter, setFilter] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const filtered = (acts ?? []).filter((a: any) => {
    if (filter !== "all" && a.activity_type !== filter) return false;
    if (selectedDate) {
      const day = new Date(a.logged_at).toISOString().slice(0, 10);
      if (day !== selectedDate) return false;
    }
    return true;
  });

  return (
    <div className="relative px-6 py-6 pb-12 space-y-6">
      <BranchArc className="absolute -top-2 -right-6 w-[180px] text-[var(--sage-200)] opacity-35 pointer-events-none" />

      <h1 className="text-display text-dark relative">My History</h1>

      <SageCard>
        <Eyebrow>Last 12 weeks</Eyebrow>
        <div className="mt-3">
          <CheckInHeatmap
            activities={acts ?? []}
            selected={selectedDate}
            onSelect={(d) => setSelectedDate(selectedDate === d ? null : d)}
          />
        </div>
        {selectedDate && (
          <button
            onClick={() => setSelectedDate(null)}
            className="mt-3 text-micro text-[var(--sage-500)]"
          >
            Clear filter · {selectedDate}
          </button>
        )}
      </SageCard>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-6 px-6 pb-1">
        {TYPES.map((t) => (
          <Chip key={t} selected={filter === t} onClick={() => setFilter(t)}>
            {t === "all" ? "All" : t.replace("_", " ")}
          </Chip>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading && <Skeleton className="h-20 w-full" />}
        {!isLoading && filtered.length === 0 && (
          <p className="text-small text-[var(--mid)] text-center py-12">No activity for these filters yet.</p>
        )}
        {filtered.map((a: any) => (
          <SageCard key={a.id} className="flex gap-3">
            <div className="text-xl shrink-0">{ICON[a.activity_type] ?? "•"}</div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between gap-2">
                <p className="text-body font-medium text-dark truncate">{a.title}</p>
                <p className="text-micro text-[var(--mid)] whitespace-nowrap">
                  {new Date(a.logged_at).toLocaleDateString("en", { month: "short", day: "numeric" })}
                </p>
              </div>
              {a.summary && <p className="text-small text-[var(--mid)] mt-1 line-clamp-2">{a.summary}</p>}
            </div>
          </SageCard>
        ))}
      </div>
    </div>
  );
}
