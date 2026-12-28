import { useEffect, useRef, useState } from "react";
import { Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { RambleWave } from "@/components/sage/RambleWave";

interface SR {
  start(): void; stop(): void;
  onresult: ((e: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: any) => void) | null;
  continuous: boolean; interimResults: boolean; lang: string;
}

export function RambleButton({
  onTranscript,
  size = "md",
  label = "Or just talk",
}: {
  onTranscript: (text: string) => void;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(true);
  const ref = useRef<SR | null>(null);

  useEffect(() => {
    const W = typeof window !== "undefined" ? (window as any) : null;
    const Ctor = W?.SpeechRecognition || W?.webkitSpeechRecognition;
    if (!Ctor) { setSupported(false); return; }
    const r: SR = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.lang = "en-US";
    let finalTxt = "";
    r.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalTxt += res[0].transcript + " ";
        else interim += res[0].transcript;
      }
      setTranscript((finalTxt + interim).trim());
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    ref.current = r;
    return () => { try { r.stop(); } catch {} };
  }, []);

  function toggle() {
    if (!ref.current) return;
    if (listening) {
      ref.current.stop();
      if (transcript) onTranscript(transcript);
    } else {
      setTranscript("");
      try { ref.current.start(); setListening(true); } catch {}
    }
  }

  const sizeMap = { sm: "size-10", md: "size-12", lg: "size-14" } as const;
  const iconSize = { sm: "size-4", md: "size-5", lg: "size-6" } as const;

  if (!supported) {
    return (
      <div className="rounded-[12px] bg-[var(--sage-100)] p-3 text-small text-[var(--mid)] text-center">
        Voice input needs Chrome. Type your update below instead.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-label="Voice"
        className={cn(
          sizeMap[size],
          "rounded-full grid place-items-center transition",
          listening
            ? "bg-[var(--sage-500)] text-white animate-pulse-ring"
            : "bg-[var(--sage-100)] text-[var(--sage-500)] hover:bg-[var(--sage-200)]"
        )}
      >
        {listening ? <Square className={iconSize[size]} /> : <RambleWave className={iconSize[size]} />}
      </button>
      {label && <span className="text-micro text-[var(--mid)]">{listening ? "Listening…" : label}</span>}
      {listening && transcript && (
        <p className="text-small italic text-[var(--mid)] max-w-xs text-center mt-1 truncate">
          "{transcript.trim().split(/\s+/).slice(-5).join(" ")}"
        </p>
      )}
    </div>
  );
}
