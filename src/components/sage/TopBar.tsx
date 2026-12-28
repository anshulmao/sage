import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Menu, X, Bell, Home, Activity, CalendarDays, Stethoscope, FileText, Settings2, LogOut, Heart, Flame, Sparkles, Wrench, ClipboardCheck, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { SageWordmark } from "@/components/sage/primitives";
import { SageLeaf } from "@/components/botanical";
import { cn } from "@/lib/utils";
import { getMyProfile, updateProfile } from "@/lib/profile.functions";
import { listNotifications, markAllNotificationsRead, markNotificationRead, createNotification } from "@/lib/notifications.functions";
import { toast } from "sonner";

const NAV = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/health", label: "My Health", icon: Activity },
  { to: "/conditions", label: "My Conditions", icon: Heart },
  { to: "/history", label: "My History", icon: CalendarDays },
  { to: "/visits", label: "My Visits", icon: Stethoscope },
  { to: "/documents", label: "My Documents", icon: FileText },
] as const;

const SEV_COLOR: Record<string, string> = {
  info: "bg-[var(--sage-100)] text-[var(--sage-600)]",
  success: "bg-[var(--alert-green-bg)] text-[var(--sage-600)]",
  warning: "bg-[var(--alert-amber-bg)] text-[var(--alert-amber)]",
  alert: "bg-[var(--alert-red-bg)] text-[var(--alert-red)]",
};

export function TopBar({ title, hideTitle }: { title?: string; hideTitle?: boolean }) {
  const [open, setOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { signOut, user, session } = useAuth();
  const nav = useNavigate();
  const fetchProfile = useServerFn(getMyProfile);
  const fetchNotifs = useServerFn(listNotifications);
  const markAll = useServerFn(markAllNotificationsRead);
  const markOne = useServerFn(markNotificationRead);
  const updateProfileFn = useServerFn(updateProfile);
  const createNotif = useServerFn(createNotification);
  const qc = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
    enabled: !!session,
  });
  const { data: notifs = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchNotifs(),
    enabled: !!session,
    refetchInterval: 60_000,
  });

  const streak = (profile as any)?.profile?.streak_count ?? 0;
  const unread = notifs.filter((n: any) => !n.is_read).length;

  useEffect(() => {
    if (!open && !bellOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setBellOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, bellOpen]);

  async function handleMarkAll() {
    await markAll({});
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }
  async function openNotif(n: any) {
    if (!n.is_read) {
      await markOne({ data: { id: n.id } });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    }
    setBellOpen(false);
    if (n.action_route) nav({ to: n.action_route });
  }

  return (
    <>
      <header className="sticky top-0 z-30 glass-bar h-14 flex items-center px-3 border-b border-[var(--border)]/60">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="size-10 rounded-full grid place-items-center hover:bg-[var(--sage-100)] transition"
        >
          <Menu className="size-5 text-[var(--dark)]" />
        </button>

        <Link to="/home" className="flex-1 flex items-center justify-center gap-2 min-w-0 px-2" aria-label="Home">
          {hideTitle ? null : title ? (
            <span className="text-h2 text-dark truncate">{title}</span>
          ) : (
            <SageWordmark />
          )}
          {streak > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
              style={{ background: "var(--gradient-streak)", color: "var(--dark)" }}
              aria-label={`${streak} day streak`}
            >
              <Flame className="size-3 text-[var(--streak-gold)]" /> {streak}
            </span>
          )}
        </Link>

        <button
          onClick={() => setBellOpen((o) => !o)}
          aria-label="Notifications"
          aria-expanded={bellOpen}
          className="size-10 rounded-full grid place-items-center hover:bg-[var(--sage-100)] transition relative"
        >
          <Bell className="size-5 text-[var(--dark)]" />
          {unread > 0 && (
            <span
              className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white grid place-items-center"
              style={{ background: "var(--gradient-emerald)" }}
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </header>

      {/* Notifications panel */}
      {bellOpen && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => setBellOpen(false)}
            className="fixed inset-0 z-40 animate-fade-in"
          />
          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed right-3 top-16 z-50 w-[92vw] max-w-sm rounded-[20px] bg-white border border-[var(--border)] shadow-modal overflow-hidden animate-pop-in"
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-[var(--sage-500)]" />
                <span className="text-h3 text-dark">Notifications</span>
              </div>
              {unread > 0 && (
                <button
                  onClick={handleMarkAll}
                  className="text-[12px] font-semibold text-[var(--sage-500)] press"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {notifs.length === 0 ? (
                <div className="px-6 py-10 text-center text-small text-[var(--mid)]">
                  All caught up.
                </div>
              ) : (
                notifs.map((n: any) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNotif(n)}
                    className={cn(
                      "w-full text-left flex gap-3 px-4 py-3 border-b border-[var(--border)]/60 transition",
                      n.is_read ? "bg-white" : "bg-[var(--sage-100)]/40 hover:bg-[var(--sage-100)]/70"
                    )}
                  >
                    <span className={cn("mt-0.5 size-7 rounded-full grid place-items-center shrink-0", SEV_COLOR[n.severity] ?? SEV_COLOR.info)}>
                      <Bell className="size-3.5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={cn("text-body truncate", n.is_read ? "text-[var(--mid)]" : "text-dark font-semibold")}>{n.title}</p>
                        <span className="text-[10px] text-[var(--light)] whitespace-nowrap">
                          {timeAgo(n.created_at)}
                        </span>
                      </div>
                      {n.body && <p className="text-small text-[var(--mid)] line-clamp-2 mt-0.5">{n.body}</p>}
                      {n.action_label && (
                        <span className="text-[11px] font-semibold text-[var(--sage-500)] mt-1 inline-block">
                          {n.action_label} →
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-[rgba(28,35,23,0.4)] animate-fade-up" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            className="absolute left-0 top-0 h-full w-[80vw] max-w-[320px] bg-[var(--card-white)] flex flex-col animate-fade-up"
          >
            <div className="px-5 pt-5 pb-6 border-b border-[var(--border)] flex items-start gap-3">
              <div className="size-12 rounded-full bg-[var(--sage-100)] grid place-items-center text-[var(--sage-500)] font-semibold">
                {(user?.email ?? "S").slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-h3 text-dark truncate">{user?.email ?? "Guest"}</p>
                <p className="text-micro text-[var(--mid)] mt-1">Sage member</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="min-w-11 min-h-11 size-11 grid place-items-center text-[var(--mid)] rounded-full hover:bg-[var(--sage-100)]"
              >
                <X className="size-4" />
              </button>
            </div>
            <nav className="flex-1 py-2">
              {NAV.map(({ to, label, icon: Icon }) => {
                const active = path.startsWith(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-5 py-3.5 text-body transition border-l-[3px]",
                      active
                        ? "bg-[var(--sage-100)] text-[var(--sage-500)] border-l-[var(--sage-500)] font-medium"
                        : "text-[var(--mid)] border-l-transparent hover:bg-[var(--sage-100)]/50"
                    )}
                  >
                    <Icon className="size-5" /> {label}
                  </Link>
                );
              })}
              <div className="my-2 mx-5 border-t border-[var(--border)]" />
              <div className="px-5 pt-2 pb-1 text-[10px] uppercase tracking-wider text-[var(--light)] font-semibold flex items-center gap-1.5">
                <Wrench className="size-3" /> Demo controls
              </div>
              <button
                onClick={async () => {
                  try {
                    await updateProfileFn({ data: { onboarded: false } });
                    await qc.invalidateQueries({ queryKey: ["profile"] });
                    setOpen(false);
                    nav({ to: "/onboarding" });
                  } catch (e: any) {
                    toast.error(e?.message ?? "Failed");
                  }
                }}
                className="w-full flex items-center gap-3 px-5 py-3 text-body text-[var(--sage-600)] hover:bg-[var(--sage-100)]/50 border-l-[3px] border-l-transparent"
              >
                <Sparkles className="size-5" /> Re-trigger onboarding
              </button>
              <button
                onClick={() => { setOpen(false); nav({ to: "/check-in" }); }}
                className="w-full flex items-center gap-3 px-5 py-3 text-body text-[var(--sage-600)] hover:bg-[var(--sage-100)]/50 border-l-[3px] border-l-transparent"
              >
                <ClipboardCheck className="size-5" /> New daily check-in
              </button>
              <button
                onClick={async () => {
                  setOpen(false);
                  if (path !== "/home") {
                    await nav({ to: "/home" });
                  }
                  // Defer so HomeAlerts is mounted before we dispatch
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent("sage:demo-alert"));
                  }, 50);
                }}
                className="w-full flex items-center gap-3 px-5 py-3 text-body text-[var(--sage-600)] hover:bg-[var(--sage-100)]/50 border-l-[3px] border-l-transparent"
              >
                <AlertTriangle className="size-5" /> Preview reminder alerts
              </button>
              <div className="my-2 mx-5 border-t border-[var(--border)]" />
              <Link
                to="/settings"
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-5 py-3.5 text-body transition border-l-[3px]",
                  path.startsWith("/settings")
                    ? "bg-[var(--sage-100)] text-[var(--sage-500)] border-l-[var(--sage-500)] font-medium"
                    : "text-[var(--mid)] border-l-transparent hover:bg-[var(--sage-100)]/50"
                )}
              >
                <Settings2 className="size-5" /> Settings
              </Link>
            </nav>
            <div className="px-5 py-4 border-t border-[var(--border)] flex items-center justify-between">
              <span className="text-micro text-[var(--light)]">Sage v1.0</span>
              <span className="inline-flex items-center gap-1.5 text-micro text-[var(--light)]">
                <SageLeaf className="size-3 text-[var(--sage-400)]" /> Powered by AI
              </span>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
}
