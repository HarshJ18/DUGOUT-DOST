"use client";

import React from "react";
import { Bell, BellOff, Flame, Zap } from "lucide-react";
import type { DramaBreakdown, Verdict } from "@/lib/types";

interface DramaMeterProps {
  score: number;
  verdict: Verdict;
  whyLine: string;
  whySource: string;
  breakdown: DramaBreakdown;
  beepEnabled: boolean;
  onToggleBeep: () => void;
  onOpenStakes: () => void;
}

const VERDICT_STYLES: Record<
  Verdict,
  {
    color: string;
    bg: string;
    border: string;
    label: string;
  }
> = {
  IGNORE: {
    color: "#64748B",
    bg: "bg-slate-800/50",
    border: "border-slate-600/40",
    label: "Stay in your spreadsheet"
  },
  GLANCE: {
    color: "#38BDF8",
    bg: "bg-sky-500/15",
    border: "border-sky-400/40",
    label: "Keep one eye on this"
  },
  "WATCH NOW": {
    color: "#F59E0B",
    bg: "bg-amber-500/15",
    border: "border-amber-400/50",
    label: "Momentum is swinging"
  },
  "DROP EVERYTHING": {
    color: "#FF2A55",
    bg: "bg-rose-500/20",
    border: "border-rose-500/70",
    label: "Peak cricket chaos!"
  }
};

export function DramaMeter({
  score,
  verdict,
  whyLine,
  whySource,
  breakdown,
  beepEnabled,
  onToggleBeep,
  onOpenStakes
}: DramaMeterProps) {
  const style = VERDICT_STYLES[verdict];
  const isDrop = verdict === "DROP EVERYTHING";

  const radius = 84;
  const circumference = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference * (1 - clamped / 100);
  const needleAngle = -90 + (clamped / 100) * 180;

  const drivers = [
    { label: "Win Swing", val: breakdown.winProbSwing, max: 30, color: "#38BDF8" },
    { label: "Wickets", val: breakdown.wicketImpact, max: 26, color: "#FF2A55" },
    { label: "Boundaries", val: breakdown.boundaryCluster, max: 14, color: "#C6FF00" },
    { label: "Pressure", val: breakdown.pressure, max: 20, color: "#F59E0B" },
    { label: "My Stakes", val: breakdown.stakesBoost, max: 25, color: "#A78BFA" }
  ];

  return (
    <section
      aria-label="Drama Meter"
      className={`relative rounded-2xl border p-4 sm:p-5 transition-colors ${style.border} bg-gradient-to-b from-pitch-900/95 to-pitch-950/95 shadow-lg ${
        isDrop ? "animate-drop-shake shadow-[0_0_32px_rgba(255,42,85,0.28)]" : ""
      }`}
    >
      {/* Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/5"
            style={{ color: style.color }}
          >
            <Flame className="h-3.5 w-3.5" />
          </span>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-200">
              Drama Meter
            </span>
            {breakdown.deathMultiplierApplied && (
              <span className="ml-2 rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-300">
                Death Overs 1.22x
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleBeep}
          aria-label={beepEnabled ? "Disable alert beep" : "Enable alert beep"}
          aria-pressed={beepEnabled}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
            beepEnabled
              ? "border-lime-electric/60 bg-lime-electric/15 text-lime-electric"
              : "border-white/10 bg-pitch-800 text-slate-400 hover:text-white"
          }`}
        >
          {beepEnabled ? (
            <Bell className="h-3 w-3" />
          ) : (
            <BellOff className="h-3 w-3" />
          )}
          <span>Alert Beep</span>
        </button>
      </div>

      {/* Main Gauge + Verdict */}
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        <div className="relative mx-auto flex w-full max-w-[230px] flex-col items-center sm:col-span-5">
          <svg
            viewBox="0 0 210 120"
            className="w-full overflow-visible"
            role="img"
            aria-label={`Drama score ${clamped} out of 100, verdict ${verdict}`}
          >
            <defs>
              <linearGradient id="dramaArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#64748B" />
                <stop offset="32%" stopColor="#38BDF8" />
                <stop offset="68%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#FF2A55" />
              </linearGradient>
            </defs>

            {/* Threshold tick marks at 25, 55, 80 */}
            {[25, 55, 80].map((t) => {
              const deg = -90 + (t / 100) * 180;
              return (
                <line
                  key={t}
                  x1="105"
                  y1="14"
                  x2="105"
                  y2="24"
                  stroke="#334155"
                  strokeWidth="1.5"
                  transform={`rotate(${deg} 105 105)`}
                />
              );
            })}

            <path
              d="M 21 105 A 84 84 0 0 1 189 105"
              fill="none"
              stroke="#1B2847"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M 21 105 A 84 84 0 0 1 189 105"
              fill="none"
              stroke="url(#dramaArcGrad)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500 ease-out"
            />

            <g
              transform={`rotate(${needleAngle} 105 105)`}
              className="transition-transform duration-500 ease-out"
            >
              <polygon
                points="105,11 100,25 110,25"
                fill="#FFFFFF"
                stroke="#050914"
                strokeWidth="1.5"
              />
            </g>

            <text
              x="105"
              y="84"
              textAnchor="middle"
              className="fill-white font-mono text-[30px] font-bold"
            >
              {clamped}
            </text>
            <text
              x="105"
              y="100"
              textAnchor="middle"
              className="fill-slate-400 font-mono text-[9px] uppercase tracking-widest"
            >
              / 100
            </text>
          </svg>

          <div
            className={`-mt-1 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1 ${style.bg} ${style.border}`}
          >
            <span
              className="font-display text-2xl sm:text-3xl tracking-wider leading-none"
              style={{ color: style.color }}
            >
              {verdict}
            </span>
          </div>
          <span className="mt-1 text-[11px] text-slate-400">{style.label}</span>
        </div>

        {/* Right Telemetry Drivers */}
        <div className="flex flex-col gap-2 sm:col-span-7">
          {/* One-line AI "why" */}
          <div
            className="rounded-xl border border-white/10 bg-pitch-950/80 px-3 py-2.5"
            style={{ borderLeftWidth: "3px", borderLeftColor: style.color }}
          >
            <div className="mb-0.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-lime-electric">
                Why right now
              </span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
                {whySource}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
              {whyLine}
            </p>
          </div>

          {/* Visual driver bars */}
          <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-white/10 bg-pitch-950/50 p-2">
            {drivers.map((d) => {
              const pct = Math.min(100, Math.round((d.val / d.max) * 100));
              return (
                <div key={d.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[9px] text-slate-400">
                    <span className="truncate">{d.label}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-pitch-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: d.color }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-slate-200">
                    +{d.val}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Stakes boost CTA */}
          <button
            type="button"
            onClick={onOpenStakes}
            className="inline-flex items-center justify-between gap-2 rounded-xl border border-lime-electric/35 bg-lime-electric/10 px-3 py-1.5 text-[11px] font-medium text-lime-electric hover:bg-lime-electric/20 focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {breakdown.stakesReason
                  ? breakdown.stakesReason
                  : "Set My Stakes (+up to 25 boost)"}
              </span>
            </span>
            <span className="shrink-0 font-semibold underline decoration-lime-electric/40">
              Edit
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
