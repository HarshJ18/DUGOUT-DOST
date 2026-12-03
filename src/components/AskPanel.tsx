"use client";

import React, { useRef, useState } from "react";
import { MessageSquare, Mic, MicOff, Send } from "lucide-react";

interface AskPanelProps {
  loading: boolean;
  answer: string | null;
  source: string | null;
  glossaryTerms: string[];
  onAsk: (question: string) => Promise<void>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AskPanel({
  loading,
  answer,
  source,
  glossaryTerms,
  onAsk
}: AskPanelProps) {
  const [question, setQuestion] = useState("");
  const [recording, setRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setVoiceNotice(null);
    await onAsk(trimmed);
  };

  const tryBrowserSpeechFallback = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setVoiceNotice("Voice input unavailable here — type your question below.");
      setRecording(false);
      return;
    }

    try {
      const rec = new RecCtor();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      speechRecRef.current = rec;
      setRecording(true);
      setVoiceNotice("Listening via browser speech...");

      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript?.trim();
        if (text) {
          setQuestion(text);
          setVoiceNotice(null);
          onAsk(text);
        }
      };
      rec.onerror = () => {
        setVoiceNotice("Mic permission denied or speech unavailable — type below.");
        setRecording(false);
      };
      rec.onend = () => {
        setRecording(false);
      };
      rec.start();
    } catch {
      setVoiceNotice("Voice input unavailable here — type your question below.");
      setRecording(false);
    }
  };

  const startPushToTalk = async () => {
    if (recording) {
      stopPushToTalk();
      return;
    }

    setVoiceNotice(null);

    // Safari-safe feature detection for MediaRecorder + getUserMedia
    const hasMedia =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    if (!hasMedia) {
      tryBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      startTimeRef.current = performance.now();
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = (performance.now() - startTimeRef.current) / 1000;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });

        if (blob.size === 0) {
          setVoiceNotice("No audio captured — try holding a bit longer or type below.");
          return;
        }

        const form = new FormData();
        form.append("audio", blob, "question.webm");
        form.append("durationSec", durationSec.toFixed(2));

        try {
          const res = await fetch("/api/stt", { method: "POST", body: form });
          const data = (await res.json()) as {
            text?: string;
            notice?: string;
            error?: string;
          };
          if (data.text && data.text.trim().length > 0) {
            setQuestion(data.text.trim());
            await onAsk(data.text.trim());
          } else {
            setVoiceNotice(
              data.notice || data.error || "Cloud STT unavailable — type or use browser mic."
            );
          }
        } catch {
          setVoiceNotice("STT request failed — type your question below.");
        }
      };

      recorder.start();
      setRecording(true);
      // Auto-stop at 9.5 seconds to respect 10s limit
      window.setTimeout(() => {
        if (mediaRecorderRef.current?.state === "recording") {
          stopPushToTalk();
        }
      }, 9500);
    } catch {
      // Mic permission denied or no audio device -> silently offer browser speech / text
      tryBrowserSpeechFallback();
    }
  };

  const stopPushToTalk = () => {
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
  };

  const quickHints = [
    "yeh DRS kya hota hai?",
    "What is the score & win prob?",
    "Explain Free Hit simply"
  ];

  return (
    <section
      aria-label="Ask Dugout Dost"
      className="broadcast-card rounded-3xl border border-white/10 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-lime-electric/15 text-lime-electric">
            <MessageSquare className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            Ask Your Watch-Buddy
          </h2>
        </div>
        {source && (
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
            {source}
          </span>
        )}
      </div>

      {/* Hint chips */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {quickHints.map((hint, idx) => (
          <button
            key={hint}
            type="button"
            onClick={() => {
              setQuestion(hint);
              onAsk(hint);
            }}
            className="rounded-full border border-white/10 bg-pitch-800/80 px-2.5 py-1 text-[11px] text-slate-300 hover:border-lime-electric/50 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            {idx === 0 ? `Try asking: '${hint}'` : hint}
          </button>
        ))}
      </div>

      {/* Input row + push-to-talk */}
      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={startPushToTalk}
          aria-label={recording ? "Stop voice recording" : "Push to talk"}
          aria-pressed={recording}
          className={`shrink-0 rounded-xl border p-2.5 transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
            recording
              ? "border-rose-500 bg-rose-500/25 text-rose-200 animate-pulse"
              : "border-white/15 bg-pitch-800 text-slate-200 hover:border-lime-electric/60"
          }`}
        >
          {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about the match or any cricket rule..."
          aria-label="Ask a question about the live match"
          maxLength={250}
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-lime-electric focus:outline-none"
        />

        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question"
          className="shrink-0 rounded-xl bg-lime-electric px-3 py-2 text-xs font-bold text-pitch-950 transition hover:brightness-110 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-white"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {voiceNotice && (
        <p className="mt-2 text-[11px] text-amber-300">{voiceNotice}</p>
      )}

      {loading && (
        <div className="mt-3 h-12 w-full animate-pulse rounded-xl bg-pitch-800" />
      )}

      {!loading && answer && (
        <div className="mt-3 rounded-xl border border-white/10 bg-pitch-950/80 p-3 text-xs leading-relaxed text-slate-100">
          <p>{answer}</p>
          {glossaryTerms.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {glossaryTerms.map((term) => (
                <span
                  key={term}
                  className="rounded-md bg-lime-electric/15 px-1.5 py-0.5 text-[10px] font-semibold text-lime-electric"
                >
                  Glossary: {term}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

