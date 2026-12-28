import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

// Minimal Web Speech API wrapper. Falls back to text when unsupported.
interface SR {
  start(): void; stop(): void;
  onresult: ((e: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: any) => void) | null;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
}

export function RambleMic({
  onTranscript,
  label = "Hold to Ramble",
  size = "lg",
}: {
  onTranscript: (text: string) => void;
  label?: string;
  size?: "lg" | "sm";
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

  if (!supported) {
    return (
      <div className="rounded-2xl border bg-secondary p-4 text-center text-xs text-muted-foreground">
        Voice input isn't supported in this browser. Try Chrome on desktop or Android.
      </div>
    );
  }

  if (size === "sm") {
    return (
      <button
        type="button"
        onClick={toggle}
        className={`size-9 rounded-full grid place-items-center ${listening ? "bg-primary text-white animate-pulse-mic" : "bg-secondary"}`}
        aria-label="Voice input"
      >
        {listening ? <Square className="size-4" /> : <Mic className="size-4" />}
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        className={`size-16 rounded-full grid place-items-center text-white shadow-xl ${listening ? "bg-accent animate-pulse-mic" : "bg-primary animate-pulse-mic"}`}
      >
        {listening ? <Square className="size-5" /> : <Mic className="size-5" />}
      </button>
      <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        {listening ? "Listening… tap to stop" : label}
      </span>
      {listening && transcript && (
        <p className="text-sm italic text-muted-foreground max-w-xs text-center truncate">
          "{transcript.trim().split(/\s+/).slice(-5).join(" ")}"
        </p>
      )}
    </div>
  );
}
