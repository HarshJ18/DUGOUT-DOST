"use client";

import React from "react";
import { History, Volume2 } from "lucide-react";

interface CatchMeUpProps {
  loading: boolean;
  lastSummary: string | null;
  lastSource: string | null;
  onRequestCatchup: (oversAway: 2 | 5 | 10) => void;
}

export function CatchMeUp({
  loading,
  lastSummary,
  lastSource,
  onRequestCatchup
}: CatchMeUpProps) {
  return (
    <section
      aria-label="Catch Me Up"
      className="broadcast-card rounded-3xl border border-white/10 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
            <History className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            Catch Me Up
          </h2>
        </div>
        {lastSource && (
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
            {lastSource}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs text-slate-400">
        Stepped away? Get a ~40-word grounded recap in your buddy&apos;s voice.
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {([2, 5, 10] as const).map((overs) => (
          <button
            key={overs}
            type="button"
            disabled={loading}
            onClick={() => onRequestCatchup(overs)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-2xl border border-sky-400/30 bg-sky-500/10 px-2 py-2.5 text-sky-200 transition hover:border-sky-400/60 hover:bg-sky-500/20 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <div className="inline-flex items-center gap-1 text-xs font-bold">
              <Volume2 className="h-3.5 w-3.5" />
              <span>Last {overs} ov</span>
            </div>
            <span className="text-[10px] text-sky-300/70">~{overs * 6} balls</span>
          </button>
        ))}
      </div>

      {loading && (
        <div className="mt-3 h-12 w-full animate-pulse rounded-xl bg-pitch-800" />
      )}

      {!loading && lastSummary && (
        <div className="mt-3 rounded-xl border border-white/10 bg-pitch-950/80 p-3 text-xs leading-relaxed text-slate-100">
          {lastSummary}
        </div>
      )}
    </section>
  );
}

