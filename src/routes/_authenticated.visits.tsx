import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAppointments, listVisits } from "@/lib/activities.functions";
import { SageCard, Eyebrow, StatusPill, Skeleton } from "@/components/sage/primitives";
import { LeafCluster } from "@/components/botanical";
import { Plus, Video, MapPin, ChevronDown } from "lucide-react";

export const Route = createFileRoute("/_authenticated/visits")({
  head: () => ({ meta: [{ title: "My Visits — Sage" }] }),
  component: Visits,
});

function Visits() {
  const fetchAppts = useServerFn(listAppointments);
  const fetchVisits = useServerFn(listVisits);
  const { data: appts, isLoading: la } = useQuery({ queryKey: ["appointments"], queryFn: () => fetchAppts() });
  const { data: visits, isLoading: lv } = useQuery({ queryKey: ["visits"], queryFn: () => fetchVisits() });

  return (
    <div className="relative px-6 py-6 pb-12 space-y-8">
      <LeafCluster className="absolute top-0 right-0 w-[160px] text-[var(--sage-200)] opacity-35 pointer-events-none" />

      <h1 className="text-display text-dark relative">My Visits</h1>

      <section>
        <div className="flex justify-between items-center mb-3">
          <Eyebrow>Upcoming</Eyebrow>
          <Link to="/schedule" className="inline-flex items-center gap-1 text-small font-medium text-[var(--sage-500)]">
            <Plus className="size-4" /> Schedule
          </Link>
        </div>
        {la ? (
          <Skeleton className="h-24 w-full" />
        ) : !appts || appts.length === 0 ? (
          <p className="text-small text-[var(--mid)]">No upcoming appointments.</p>
        ) : (
          <div className="space-y-3">
            {appts.map((a: any) => (
              <SageCard key={a.id}>
                <div className="flex justify-between items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-h3 text-dark capitalize">{a.specialty.replace(/_/g, " ")}</p>
                    {a.doctor_name && <p className="text-small text-[var(--mid)]">{a.doctor_name}</p>}
                    <div className="flex items-center gap-2 text-micro text-[var(--mid)] mt-2">
                      <span>{a.preferred_date} · {a.preferred_time_slot}</span>
                      <span className="inline-flex items-center gap-1">
                        {a.consultation_type === "video" ? <Video className="size-3" /> : <MapPin className="size-3" />}
                        {a.consultation_type === "video" ? "Video" : "In-clinic"}
                      </span>
                    </div>
                  </div>
                  <StatusPill status="confirmed" />
                </div>
                {a.reason && <p className="text-body text-dark/80 mt-3">{a.reason}</p>}
                <p className="text-micro text-[var(--light)] mt-2 font-mono">Conf: {a.confirmation_code}</p>
              </SageCard>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex justify-between items-center mb-3">
          <Eyebrow>Past visits</Eyebrow>
          <Link to="/record" className="inline-flex items-center gap-1 text-small font-medium text-[var(--sage-500)]">
            <Plus className="size-4" /> Record visit
          </Link>
        </div>
        {lv ? (
          <Skeleton className="h-24 w-full" />
        ) : !visits || visits.length === 0 ? (
          <p className="text-small text-[var(--mid)]">No recorded visits yet.</p>
        ) : (
          <div className="space-y-3">
            {visits.map((v: any) => (
              <SageCard key={v.id} className="!p-0 overflow-hidden">
                <details className="group">
                  <summary className="cursor-pointer p-4 flex items-center justify-between gap-3 list-none">
                    <div className="min-w-0">
                      <p className="text-body font-medium text-dark truncate">{v.doctor_name ?? "Doctor visit"}{v.specialty ? ` · ${v.specialty}` : ""}</p>
                      <p className="text-micro text-[var(--mid)]">{new Date(v.visited_at).toLocaleDateString()}</p>
                    </div>
                    <ChevronDown className="size-4 text-[var(--mid)] transition group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 text-body">
                    {v.extracted_data?.summary && <p className="text-dark">{v.extracted_data.summary}</p>}
                    {v.transcript && (
                      <details className="bg-[var(--off-white)] rounded-[12px] p-3">
                        <summary className="text-micro text-[var(--mid)] cursor-pointer">Transcript</summary>
                        <p className="mt-2 whitespace-pre-wrap text-small text-dark/80">{v.transcript}</p>
                      </details>
                    )}
                  </div>
                </details>
              </SageCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
