import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { TopBar } from "@/components/sage/TopBar";

export const Route = createFileRoute("/_authenticated")({
  component: AuthLayout,
});

function AuthLayout() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getMyProfile);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [session, loading, navigate]);

  const { data, isLoading: profileLoading, isFetching: profileFetching } = useQuery({
    queryKey: ["profile", session?.user.id],
    queryFn: () => fetchProfile(),
    enabled: !loading && !!session,
  });

  useEffect(() => {
    if (!session || profileLoading || profileFetching || !data) return;
    if (!data.profile?.onboarded && window.location.pathname !== "/onboarding") {
      // "Revisit later" sets a session flag so we don't bounce them right back
      try {
        if (sessionStorage.getItem("sage:onboarding-snoozed") === "1") return;
      } catch {}
      navigate({ to: "/onboarding", replace: true });
    }
  }, [session, data, profileLoading, profileFetching, navigate]);

  if (loading || !session || (profileLoading && !data)) {
    return <div className="min-h-dvh grid place-items-center text-small text-[var(--mid)]">Loading…</div>;
  }

  return (
    <div className="min-h-dvh bg-[var(--off-white)]">
      <TopBar />
      <main className="mx-auto max-w-lg">
        <Outlet />
      </main>
      
    </div>
  );
}
