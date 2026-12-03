"use client";

import React, { useState } from "react";
import { Activity } from "lucide-react";
import type { ServiceHealth } from "@/lib/types";

interface AiStatusBadgeProps {
  health: ServiceHealth | null;
}

export function AiStatusBadge({ health }: AiStatusBadgeProps) {
  const [open, setOpen] = useState(false);

  const items: Array<{ label: string; status: "live" | "fallback" }> = health
    ? [
        { label: "Gemini LLM", status: health.gemini },
        { label: "Groq LLM", status: health.groq_llm },
        { label: "Groq STT", status: health.groq_stt },
        { label: "ElevenLabs TTS", status: health.tts },
        { label: "3D Avatar", status: health.avatar }
      ]
    : [];

  const liveCount = items.filter((i) => i.status === "live").length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="AI and voice service status"
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-pitch-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-white/30 focus:outline-none focus:ring-2 focus:ring-lime-electric"
      >
        <Activity className="h-3 w-3 text-lime-electric" />
        <span>
          AI: {health ? (liveCount > 0 ? `${liveCount}/5 Live` : "Fallback Ready") : "..."}
        </span>
      </button>

      {open && health && (
        <div className="absolute right-0 top-9 z-40 w-52 rounded-xl border border-white/15 bg-pitch-900 p-3 shadow-2xl">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Service Health
          </div>
          <ul className="space-y-1.5 text-xs">
            {items.map((item) => (
              <li key={item.label} className="flex items-center justify-between">
                <span className="text-slate-300">{item.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    item.status === "live"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-700/80 text-slate-300"
                  }`}
                >
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

