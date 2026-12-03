"use client";

import React, { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import type { BallEvent, MomentCard } from "@/lib/types";

interface DramaTimelineProps {
  events: BallEvent[];
  winProbs: number[];
  moments: MomentCard[];
  currentIndex: number;
  battingTeamShort: string;
  onJumpToBall: (index: number) => void;
}

export function DramaTimeline({
  events,
  winProbs,
  moments,
  currentIndex,
  battingTeamShort,
  onJumpToBall
}: DramaTimelineProps) {
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<"winprob" | "manhattan">("winprob");

  const width = 520;
  const height = 140;
  const padX = 16;
  const padY = 16;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const total = Math.max(1, events.length - 1);
  const toX = (idx: number) => padX + (idx / total) * innerW;
  const toY = (prob: number) => padY + (1 - Math.max(1, Math.min(99, prob)) / 100) * innerH;

  const fullPoints = winProbs.map((p, i) => `${toX(i).toFixed(1)},${toY(p).toFixed(1)}`).join(" ");
  const playedSlice = winProbs.slice(0, currentIndex + 1);
  const playedPoints = playedSlice
    .map((p, i) => `${toX(i).toFixed(1)},${toY(p).toFixed(1)}`)
    .join(" ");
  const playedAreaPoints =
    playedSlice.length > 0
      ? `${toX(0).toFixed(1)},${height - padY} ${playedPoints} ${toX(
          playedSlice.length - 1
        ).toFixed(1)},${height - padY}`
      : "";

  const cursorX = toX(currentIndex);
  const cursorY = toY(winProbs[currentIndex] ?? 50);

  // Over-by-over Manhattan aggregation
  const overBars = useMemo(() => {
    const map = new Map<
      number,
      { over: number; runs: number; wickets: number; startIndex: number; endIndex: number }
    >();
    events.forEach((ev, idx) => {
      const existing = map.get(ev.over);
      if (!existing) {
        map.set(ev.over, {
          over: ev.over,
          runs: ev.runs,
          wickets: ev.wicket ? 1 : 0,
          startIndex: idx,
          endIndex: idx
        });
      } else {
        existing.runs += ev.runs;
        if (ev.wicket) existing.wickets += 1;
        existing.endIndex = idx;
      }
    });
    return Array.from(map.values());
  }, [events]);

  const maxOverRuns = Math.max(12, ...overBars.map((o) => o.runs));
  const currentOver = events[currentIndex]?.over ?? 0;

  const activeMoment =
    moments.find((m) => m.id === selectedMomentId) ??
    [...moments].reverse().find((m) => m.ballIndex <= currentIndex) ??
    moments[0] ??
    null;

  return (
    <section
      aria-label="Drama Timeline"
      className="broadcast-card rounded-3xl border border-white/10 p-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            {chartMode === "winprob"
              ? "Win Probability & Moment Spikes"
              : "Over-by-Over Runs (Manhattan)"}
          </h2>
          <p className="text-[11px] text-slate-400">
            {chartMode === "winprob"
              ? `${battingTeamShort} win % · Tap any spike to jump replay`
              : "Tap any over bar to jump replay · Red dots = wickets"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-pitch-950 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setChartMode("winprob")}
              className={`rounded-lg px-2 py-1 transition ${
                chartMode === "winprob"
                  ? "bg-pitch-700 text-lime-electric"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Win %
            </button>
            <button
              type="button"
              onClick={() => setChartMode("manhattan")}
              className={`rounded-lg px-2 py-1 transition ${
                chartMode === "manhattan"
                  ? "bg-pitch-700 text-lime-electric"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Manhattan
            </button>
          </div>

          <span className="rounded-full bg-pitch-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-lime-electric">
            {winProbs[currentIndex] ?? 50}%
          </span>
        </div>
      </div>

      <div className="relative w-full">
        {chartMode === "winprob" ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-36 w-full overflow-visible"
            role="img"
            aria-label="Win probability line chart with key moment markers"
          >
            <defs>
              <linearGradient id="winProbArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C6FF00" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#C6FF00" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            <line
              x1={padX}
              y1={toY(50)}
              x2={width - padX}
              y2={toY(50)}
              stroke="#334155"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text x={padX} y={toY(50) - 4} className="fill-slate-500 text-[9px] font-mono">
              50%
            </text>

            {fullPoints && (
              <polyline
                fill="none"
                stroke="#1E293B"
                strokeWidth="2"
                points={fullPoints}
              />
            )}

            {playedAreaPoints && (
              <polygon fill="url(#winProbArea)" points={playedAreaPoints} />
            )}

            {playedPoints && (
              <polyline
                fill="none"
                stroke="#C6FF00"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={playedPoints}
              />
            )}

            {moments.map((m) => {
              const mx = toX(m.ballIndex);
              const my = toY(winProbs[m.ballIndex] ?? 50);
              const isSelected = activeMoment?.id === m.id;
              const fill =
                m.severity === "high"
                  ? "#FF2A55"
                  : m.severity === "milestone"
                  ? "#C6FF00"
                  : "#38BDF8";

              return (
                <g
                  key={m.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedMomentId(m.id);
                    onJumpToBall(m.ballIndex);
                  }}
                >
                  <circle
                    cx={mx}
                    cy={my}
                    r={isSelected ? 7 : 5}
                    fill={fill}
                    stroke="#050914"
                    strokeWidth="2"
                  />
                  <title>{`${m.overLabel}: ${m.title}`}</title>
                </g>
              );
            })}

            <line
              x1={cursorX}
              y1={padY}
              x2={cursorX}
              y2={height - padY}
              stroke="#38BDF8"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <circle
              cx={cursorX}
              cy={cursorY}
              r="5.5"
              fill="#FFFFFF"
              stroke="#38BDF8"
              strokeWidth="2.5"
            />
          </svg>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-36 w-full overflow-visible"
            role="img"
            aria-label="Over by over Manhattan bar chart"
          >
            {overBars.map((bar, idx) => {
              const slotW = innerW / Math.max(1, overBars.length);
              const barW = Math.max(8, slotW * 0.68);
              const x = padX + idx * slotW + (slotW - barW) / 2;
              const barH = Math.max(3, (bar.runs / maxOverRuns) * (innerH - 12));
              const y = height - padY - barH;
              const isPlayed = bar.over <= currentOver;
              const isCurrent = bar.over === currentOver;

              return (
                <g
                  key={bar.over}
                  className="cursor-pointer"
                  onClick={() => onJumpToBall(bar.endIndex)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="3"
                    fill={
                      isCurrent
                        ? "#C6FF00"
                        : isPlayed
                        ? "#38BDF8"
                        : "#1E293B"
                    }
                  />
                  {Array.from({ length: bar.wickets }).map((_, wIdx) => (
                    <circle
                      key={wIdx}
                      cx={x + barW / 2}
                      cy={Math.max(8, y - 6 - wIdx * 7)}
                      r="3"
                      fill="#FF2A55"
                    />
                  ))}
                  {bar.over % 2 === 0 && (
                    <text
                      x={x + barW / 2}
                      y={height - 3}
                      textAnchor="middle"
                      className="fill-slate-500 text-[8px] font-mono"
                    >
                      {bar.over + 1}
                    </text>
                  )}
                  <title>{`Over ${bar.over + 1}: ${bar.runs} runs, ${bar.wickets} wkt`}</title>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {activeMoment && (
        <div className="mt-2 rounded-xl border border-white/10 bg-pitch-950/75 px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-lime-electric">
              <Sparkles className="h-3 w-3" />
              {activeMoment.overLabel} · {activeMoment.title}
            </span>
            <button
              type="button"
              onClick={() => onJumpToBall(activeMoment.ballIndex)}
              className="rounded-md bg-pitch-800 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-pitch-700 focus:outline-none focus:ring-2 focus:ring-lime-electric"
            >
              Jump
            </button>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">{activeMoment.description}</p>
        </div>
      )}

      <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {moments.map((m) => {
          const isCurrent = Math.abs(m.ballIndex - currentIndex) <= 2;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMomentId(m.id);
                onJumpToBall(m.ballIndex);
              }}
              className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-left transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                isCurrent
                  ? "border-lime-electric/70 bg-lime-electric/10"
                  : "border-white/10 bg-pitch-800/70 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                <span>Ov {m.overLabel}</span>
                <span className="rounded bg-white/10 px-1 py-0.2 text-[9px] text-white">
                  {m.tag}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-100 whitespace-nowrap">
                {m.title}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
