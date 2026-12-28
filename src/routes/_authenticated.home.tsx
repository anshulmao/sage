import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { getDashboard } from "@/lib/dashboard.functions";
import { SageFAB } from "@/components/sage/FAB";
import { HomeAlerts } from "@/components/sage/HomeAlerts";
import { ConditionCard } from "@/components/sage/ConditionCard";
import { LeafCluster } from "@/components/botanical";
import {
  ClipboardCheck, ArrowRight, Activity, Check, Sparkles, MessageCircle, ChevronDown, Heart,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Home — Sage" }] }),
  component: Home,
});

function splitBrief(text: string): string[] {
  if (!text) return [];
  // Split on bullet markers or newlines
  return text
    .split(/\r?\n|(?:^|\s)[•\-*]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 6);
}

function Home() {
  const fetchDashboard = useServerFn(getDashboard);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: () => fetchDashboard() });

  const profile = data?.profile;
  const checkIns = data?.checkIns ?? [];
  const conditions = data?.conditions ?? [];
  const medications = data?.medications ?? [];
  const visits = data?.visits ?? [];
  const nextAppointment = data?.nextAppointment ?? null;
  const brief = data?.brief ?? "";

  const today = new Date().toDateString();
  const todayCheckin = checkIns.find((c: any) => new Date(c.logged_at).toDateString() === today);
  const firstName = profile?.name?.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const [expanded, setExpanded] = useState(false);
  const bullets = splitBrief(brief);
  const firstBullet = bullets[0] ?? "";

  function askMore() {
    navigate({ to: "/ask", search: { q: brief } as any });
  }

  // Deterministic background so the page never flashes the old theme during the
  // empty/loading window before data arrives.
  return (
    <div
      className="relative px-5 pt-3 pb-36 min-h-[calc(100vh-3.5rem)]"
      style={{ background: "var(--gradient-hero), var(--gradient-aurora)" }}
    >
      <LeafCluster className="absolute -top-2 right-0 w-[240px] text-[var(--sage-400)] opacity-30 pointer-events-none" />
      <div
        aria-hidden
        className="absolute top-32 -left-10 w-48 h-48 rounded-full pointer-events-none blur-3xl"
        style={{ background: "radial-gradient(closest-side, rgba(201,168,76,0.18), transparent)" }}
      />

      {/* Greeting */}
      <div className="relative mb-5 animate-fade-up">
        <p className="text-body text-[var(--mid)]">{greet},</p>
        <h1 className="text-display text-dark mt-0.5">{firstName}</h1>
      </div>

      <div className="grid grid-cols-6 gap-3 relative stagger">
        {/* HERO — Daily Check-In */}
        {todayCheckin ? (
          <div className="col-span-6 relative bg-white border border-[var(--sage-200)] rounded-[26px] py-5 px-6 flex items-center justify-center gap-2.5 text-[var(--sage-600)] shadow-card overflow-hidden">
            <div
              aria-hidden
              className="absolute -right-10 -top-10 size-32 rounded-full opacity-50 pointer-events-none blur-2xl"
              style={{ background: "var(--gradient-gold)" }}
            />
            <div className="size-9 rounded-full bg-[var(--sage-100)] grid place-items-center">
              <Check className="size-5 text-[var(--sage-600)]" />
            </div>
            <span className="text-h2">Done for today</span>
          </div>
        ) : (
          <Link
            to="/check-in"
            className="col-span-6 relative block rounded-[26px] py-6 px-6 flex items-center gap-3 press text-white overflow-hidden shadow-hero"
            style={{ background: "var(--gradient-emerald)" }}
          >
            <span aria-hidden className="absolute inset-0 sheen opacity-40 pointer-events-none" />
            <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-[var(--gold)]/25 blur-2xl" />
            <div className="size-11 rounded-full bg-white/15 grid place-items-center relative">
              <ClipboardCheck className="size-5 text-white" />
            </div>
            <div className="flex-1 relative">
              <p className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">Today</p>
              <span className="block text-h2 text-white mt-0.5">Daily Check-In</span>
            </div>
            <ArrowRight className="size-5 text-white relative" />
          </Link>
        )}

        {/* Daily summary — expandable, takes full width since streak/ramble removed */}
        {(brief || isLoading) && (
          <div className="col-span-6 relative rounded-[26px] bg-white border border-[var(--border)] shadow-card p-5 overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-14 -right-10 size-44 rounded-full blur-3xl opacity-70"
              style={{ background: "var(--gradient-gold)" }}
            />
            <div className="flex items-center gap-2 mb-2 relative">
              <span className="grid place-items-center size-6 rounded-full" style={{ background: "var(--gradient-gold)" }}>
                <Sparkles className="size-3.5 text-white" />
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[var(--sage-600)] font-semibold">Today at a glance</span>
            </div>

            {/* Collapsed: one bullet. Expanded: all bullets. */}
            {bullets.length === 0 ? (
              <p className="text-body text-[var(--mid)] italic relative">Putting together your morning brief…</p>
            ) : !expanded ? (
              <p className="text-body text-dark leading-relaxed relative">{firstBullet}</p>
            ) : (
              <ul className="space-y-2 relative">
                {bullets.map((b, i) => (
                  <li key={i} className="flex gap-2 text-body text-dark leading-relaxed">
                    <span className="text-[var(--gold)] mt-1.5 size-1.5 rounded-full bg-[var(--gold)] shrink-0" />
                    <span className="flex-1">{b}</span>
                  </li>
                ))}
              </ul>
            )}

            {brief && (
              <div className="mt-3 flex items-center gap-2 relative">
                {bullets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => !e)}
                    className="inline-flex items-center gap-1 rounded-full text-[13px] font-semibold px-3 py-2 bg-[var(--sage-100)] text-[var(--sage-600)] active:scale-95 transition"
                  >
                    {expanded ? "Show less" : "Read more"}
                    <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={askMore}
                  className="inline-flex items-center gap-1.5 rounded-full text-white text-[13px] font-semibold px-4 py-2 active:scale-95 transition shadow-card"
                  style={{ background: "var(--gradient-emerald)" }}
                >
                  <MessageCircle className="size-3.5" /> Ask more
                </button>
              </div>
            )}
          </div>
        )}

        {/* Conditions preview (first 2) */}
        {conditions.length > 0 && (
          <div className="col-span-6 flex items-center justify-between pt-2 pl-1 pr-1">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-[var(--gold)]" />
              <h2 className="text-h2 text-dark">My conditions</h2>
            </div>
            {conditions.length > 2 && (
              <Link to="/conditions" className="text-[12px] font-semibold text-[var(--sage-500)] press">See all →</Link>
            )}
          </div>
        )}

        {conditions.slice(0, 2).map((c: any) => (
          <div key={c.id} className="col-span-6">
            <ConditionCard
              condition={c}
              medications={medications}
              visits={visits}
              nextAppointment={nextAppointment}
              context="home"
            />
          </div>
        ))}

        {/* My Health — now emerald CTA */}
        <Link
          to="/health"
          className="col-span-6 relative block rounded-[24px] py-5 px-5 flex items-center gap-3 press text-white overflow-hidden shadow-hero"
          style={{ background: "var(--gradient-emerald)" }}
        >
          <span aria-hidden className="absolute inset-0 sheen opacity-30 pointer-events-none" />
          <div className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-[var(--gold)]/25 blur-2xl" />
          <div className="size-10 rounded-full bg-white/15 grid place-items-center relative">
            <Activity className="size-5 text-white" />
          </div>
          <span className="flex-1 text-h2 text-white relative">My Health</span>
          <ArrowRight className="size-5 text-white relative" />
        </Link>

        {/* My Conditions link */}
        <Link
          to="/conditions"
          className="col-span-6 relative block bg-white border border-[var(--sage-200)] rounded-[24px] py-4 px-5 flex items-center gap-3 press shadow-card overflow-hidden"
        >
          <div className="size-10 rounded-full bg-[var(--sage-100)] grid place-items-center">
            <Heart className="size-5 text-[var(--sage-600)]" />
          </div>
          <span className="flex-1 text-h2 text-[var(--sage-700)]">My Conditions</span>
          <ArrowRight className="size-5 text-[var(--sage-600)]" />
        </Link>
      </div>

      <SageFAB />
      <HomeAlerts />
    </div>
  );
}
