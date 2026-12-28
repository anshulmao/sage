import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading) return;
    navigate({ to: session ? "/home" : "/login", replace: true });
  }, [session, loading, navigate]);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="size-12 rounded-full bg-primary/10 grid place-items-center">
          <div className="size-3 rounded-full bg-primary animate-pulse" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Chronicle</p>
      </div>
    </main>
  );
}