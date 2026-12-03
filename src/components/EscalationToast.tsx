"use client";

import React from "react";
import { AlertTriangle, BellOff, History, X } from "lucide-react";
import type { Verdict } from "@/lib/types";

interface EscalationToastProps {
  visible: boolean;
  fromVerdict: Verdict;
  toVerdict: Verdict;
  onCatchMeUp: () => void;
  onDnd5Min: () => void;
  onDismiss: () => void;
}

export function EscalationToast({
  visible,
  fromVerdict,
  toVerdict,
  onCatchMeUp,
  onDnd5Min,
  onDismiss
}: EscalationToastProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-40 rounded-2xl border border-amber-400/50 bg-pitch-900/95 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Drama Escalated
            </div>
            <div className="text-xs text-slate-200">
              {fromVerdict} → <strong className="text-white">{toVerdict}</strong>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="rounded-lg p-1 text-slate-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={onCatchMeUp}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-lime-electric px-2.5 py-1.5 text-xs font-bold text-pitch-950 hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-white"
        >
          <History className="h-3.5 w-3.5" />
          Catch me up
        </button>
        <button
          type="button"
          onClick={onDnd5Min}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-pitch-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
        >
          <BellOff className="h-3.5 w-3.5" />
          DND 5m
        </button>
      </div>
    </div>
  );
}

