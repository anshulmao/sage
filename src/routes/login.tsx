import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { SageButton, SageInput } from "@/components/sage/primitives";
import { LeafCluster, SageLeaf } from "@/components/botanical";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Sage" },
      { name: "description", content: "Sign in to Sage with your email and password." },
    ],
  }),
  component: LoginPage,
});

type Mode = "signin" | "signup";

function LoginPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { session, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && session) navigate({ to: "/home", replace: true });
  }, [session, loading, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters.");
    setSubmitting(true);
    try {
      try { sessionStorage.removeItem("sage:onboarding-snoozed"); } catch {}
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/home` },
        });
        if (error) throw error;
        toast.success("Account created. Welcome to Sage.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-dvh bg-[var(--off-white)] flex items-center justify-center px-6 py-12 overflow-hidden">
      <LeafCluster className="absolute -right-20 top-20 w-[420px] text-[var(--sage-200)] opacity-50" />
      <LeafCluster className="absolute -left-32 bottom-0 w-[300px] text-[var(--sage-200)] opacity-30 -scale-x-100" />

      <div className="w-full max-w-md animate-fade-up relative z-10">
        <div className="text-center mb-10">
          <SageLeaf className="size-12 text-[var(--sage-500)] mx-auto mb-4" />
          <h1 className="text-display text-dark">Sage</h1>
          <p className="text-body text-[var(--mid)] mt-2">Your daily health companion</p>
        </div>

        <form onSubmit={submit} className="bg-[var(--card-white)] border border-[var(--border)] rounded-[24px] p-8 space-y-5 shadow-card">
          <h2 className="text-h1 text-dark">{mode === "signin" ? "Welcome back" : "Create your account"}</h2>

          <label className="block">
            <span className="text-micro text-[var(--mid)]">Email</span>
            <SageInput
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo@example.invalid"
              className="mt-2"
            />
          </label>

          <label className="block">
            <span className="text-micro text-[var(--mid)]">Password</span>
            <SageInput
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-2"
            />
          </label>

          <SageButton type="submit" disabled={submitting} className="w-full">
            {submitting ? "Please wait…" : mode === "signin" ? "Sign in →" : "Create account →"}
          </SageButton>

          <p className="text-small text-[var(--mid)] text-center">
            {mode === "signin" ? "New to Sage? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-[var(--sage-500)] font-medium"
            >
              {mode === "signin" ? "Create one" : "Sign in"}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}