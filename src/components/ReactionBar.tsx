"use client";

import React from "react";
import type { ReactionType } from "@/lib/avatar/audioAnalyser";

interface ReactionBarProps {
  onReact: (type: ReactionType) => void;
}

const REACTIONS: Array<{
  type: ReactionType;
  emoji: string;
  label: string;
  cls: string;
}> = [
  {
    type: "six",
    emoji: "🔥",
    label: "SIX!",
    cls: "border-lime-electric/35 bg-lime-electric/10 text-lime-electric hover:bg-lime-electric/20"
  },
  {
    type: "wicket",
    emoji: "🎯",
    label: "WICKET!",
    cls: "border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
  },
  {
    type: "umpire",
    emoji: "🤨",
    label: "UMPIRING?!",
    cls: "border-amber-400/35 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
  },
  {
    type: "clutch",
    emoji: "⚡",
    label: "CLUTCH!",
    cls: "border-sky-400/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25"
  }
];

export function ReactionBar({ onReact }: ReactionBarProps) {
  return (
    <div
      aria-label="Quick Crowd Reactions"
      className="flex items-center justify-between gap-1.5 rounded-2xl border border-white/10 bg-pitch-900/80 p-1.5"
    >
      {REACTIONS.map((r) => (
        <button
          key={r.type}
          type="button"
          onClick={() => onReact(r.type)}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-lime-electric ${r.cls}`}
        >
          <span aria-hidden="true">{r.emoji}</span>
          <span>{r.label}</span>
        </button>
      ))}
    </div>
  );
}

