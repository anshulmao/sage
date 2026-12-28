import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { getMyProfile } from "@/lib/profile.functions";
import { askChronicle, confirmSageAction } from "@/lib/chat.functions";
import { RambleButton } from "@/components/sage/RambleButton";
import { SageLeaf } from "@/components/botanical";
import { ApprovalCard, type PendingAction } from "@/components/sage/ApprovalCard";
import { Send, Plus } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ask")({
  head: () => ({ meta: [{ title: "Ask Sage — Sage" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s.q === "string" ? s.q : undefined,
    ramble: s.ramble === "1" || s.ramble === true ? true : undefined,
  }),
  component: Ask,
});

type Msg = {
  role: "user" | "assistant";
  content: string;
  pendingAction?: PendingAction | null;
  actionDone?: "approved" | "dismissed";
};

function Ask() {
  const fetchProfile = useServerFn(getMyProfile);
  const ask = useServerFn(askChronicle);
  const confirm = useServerFn(confirmSageAction);
  const qc = useQueryClient();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const navTo = useNavigate();
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content: `Hi${data?.profile?.name ? ` ${data.profile.name.split(" ")[0]}` : ""} — I have your full health history. Ask me anything, or tell me to schedule, log a visit, or add a condition.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [approvingIdx, setApprovingIdx] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const seededRef = useRef(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  useEffect(() => {
    if (seededRef.current) return;
    if (search.q && search.q.trim()) {
      seededRef.current = true;
      const seeded = search.ramble
        ? search.q.trim()
        : `About today's summary: ${search.q.trim()} — can you go deeper on this?`;
      send(seeded);
      navigate({ search: (s: any) => ({ ...s, q: undefined, ramble: undefined }), replace: true } as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.q]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content) return;
    const history: Msg[] = [...messages, { role: "user", content }];
    setMessages(history);
    setInput("");
    setThinking(true);
    try {
      // Strip UI-only fields before sending
      const payload = history.map((m) => ({ role: m.role, content: m.content }));
      const res = await ask({ data: { messages: payload } });
      setMessages([
        ...history,
        { role: "assistant", content: res.reply, pendingAction: res.pendingAction ?? null },
      ]);
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't respond");
    } finally {
      setThinking(false);
    }
  }

  async function approve(idx: number) {
    const m = messages[idx];
    if (!m.pendingAction) return;
    setApprovingIdx(idx);
    try {
      const res = await confirm({ data: { kind: m.pendingAction.kind, payload: m.pendingAction.payload } });
      setMessages((prev) => {
        const next = [...prev];
        next[idx] = { ...next[idx], actionDone: "approved" };
        next.push({ role: "assistant", content: res.message });
        return next;
      });
      // Refresh dashboard / lists
      qc.invalidateQueries();
      toast.success(res.message);
    } catch (e: any) {
      toast.error(e.message ?? "Couldn't save");
    } finally {
      setApprovingIdx(null);
    }
  }

  function dismiss(idx: number) {
    setMessages((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], actionDone: "dismissed" };
      return next;
    });
  }

  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] bg-[var(--off-white)]">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 pt-5 pb-5 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "ml-8" : "mr-8"}>
            {m.role === "assistant" && (
              <div className="flex items-center gap-1.5 mb-1.5">
                <SageLeaf className="size-3 text-[var(--sage-500)]" />
                <p className="text-micro text-[var(--sage-500)]">Sage</p>
              </div>
            )}
            <div
              className={
                m.role === "user"
                  ? "rounded-[18px] rounded-tr-[4px] px-4 py-3 bg-[var(--sage-500)] text-white shadow-card"
                  : "rounded-[18px] rounded-tl-[4px] px-4 py-3 bg-[var(--card-white)] border border-[var(--border)] text-dark shadow-card"
              }
            >
              <div className="prose prose-sm max-w-none [&_p]:my-1 [&_ul]:my-1 [&_*]:text-inherit">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
            </div>
            {m.pendingAction && (
              <ApprovalCard
                action={m.pendingAction}
                onApprove={() => approve(i)}
                onDismiss={() => dismiss(i)}
                busy={approvingIdx === i}
                done={m.actionDone}
              />
            )}
          </div>
        ))}
        {thinking && (
          <div className="mr-8 flex items-center gap-2 text-small text-[var(--mid)]">
            <span className="inline-block size-2 rounded-full bg-[var(--sage-400)] animate-pulse" />
            Sage is thinking…
          </div>
        )}
      </div>

      <div className="relative border-t border-[var(--border)] bg-[var(--card-white)] px-4 py-3 flex items-center gap-2">
        {attachMenuOpen && (
          <div className="absolute bottom-full left-4 mb-2 bg-[var(--card-white)] border border-[var(--border)] rounded-[16px] shadow-card p-2 space-y-1 z-10 min-w-[200px] animate-fade-up">
            <button
              type="button"
              onClick={() => { setAttachMenuOpen(false); navTo({ to: "/documents" }); }}
              className="w-full text-left px-3 py-2 rounded-[10px] text-body text-dark hover:bg-[var(--sage-100)]"
            >📎 Upload document</button>
            <button
              type="button"
              onClick={() => { setAttachMenuOpen(false); navTo({ to: "/record" }); }}
              className="w-full text-left px-3 py-2 rounded-[10px] text-body text-dark hover:bg-[var(--sage-100)]"
            >🎙️ Record a visit</button>
            <button
              type="button"
              onClick={() => { setAttachMenuOpen(false); send("I'd like to attach a photo or scan — what should I do?"); }}
              className="w-full text-left px-3 py-2 rounded-[10px] text-body text-dark hover:bg-[var(--sage-100)]"
            >📷 Camera / image</button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setAttachMenuOpen((o) => !o)}
          className="size-10 rounded-full bg-[var(--sage-100)] text-[var(--sage-700)] grid place-items-center hover:bg-[var(--sage-200)] transition"
          aria-label="Attach"
        >
          <Plus className={`size-5 transition ${attachMenuOpen ? "rotate-45" : ""}`} />
        </button>
        <RambleButton onTranscript={(t) => send(t)} size="sm" label="Ramble" />
        <input
          aria-label="Message Sage"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          placeholder="Ask anything about your health…"
          className="flex-1 bg-[var(--off-white)] border-[1.5px] border-[var(--border)] rounded-full px-4 py-3 text-body text-dark placeholder:text-[var(--light)] focus:outline-none focus:border-[var(--sage-500)] transition"
        />
        <button
          onClick={() => send()}
          disabled={thinking || !input.trim()}
          className="size-12 rounded-full bg-[var(--sage-500)] text-white grid place-items-center disabled:opacity-40 active:scale-95 transition"
          aria-label="Send"
        >
          <Send className="size-5" />
        </button>
      </div>
    </div>
  );
}
