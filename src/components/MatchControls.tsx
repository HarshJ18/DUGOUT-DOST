"use client";

import React from "react";
import { ClipboardList, Pause, Play, RotateCcw, Shuffle, Trophy } from "lucide-react";
import type { FantasyScoreResult } from "@/lib/engine";
import type { BallEvent, MatchScenario, ScenarioId } from "@/lib/types";
import { getTeamById } from "@/lib/sim/teams";

interface MatchControlsProps {
  scenarios: MatchScenario[];
  scenario: MatchScenario;
  currentIndex: number;
  currentEvent: BallEvent;
  recentEvents: BallEvent[];
  fantasyScore: FantasyScoreResult;
  isPlaying: boolean;
  speed: 1 | 4 | 10;
  onTogglePlay: () => void;
  onChangeSpeed: (s: 1 | 4 | 10) => void;
  onScrub: (idx: number) => void;
  onRestart: () => void;
  onSelectScenario: (id: ScenarioId) => void;
  onOpenScorecard: () => void;
}

export function MatchControls({
  scenarios,
  scenario,
  currentIndex,
  currentEvent,
  recentEvents,
  fantasyScore,
  isPlaying,
  speed,
  onTogglePlay,
  onChangeSpeed,
  onScrub,
  onRestart,
  onSelectScenario,
  onOpenScorecard
}: MatchControlsProps) {
  const state = currentEvent.stateAfter;
  const batTeam = getTeamById(state.battingTeamId);
  const bowlTeam = getTeamById(state.bowlingTeamId);
  const strikerStat = state.batterStats[state.strikerId];
  const strikerName =
    batTeam.players.find((p) => p.id === state.strikerId)?.shortName ?? "Batter";
  const bowlerName =
    bowlTeam.players.find((p) => p.id === state.bowlerId)?.shortName ?? "Bowler";
  const bowlerStat = state.bowlerStats[state.bowlerId];

  const needed =
    state.target !== null ? Math.max(0, state.target - state.runs) : null;
  const ballsLeft = Math.max(0, 120 - state.legalBalls);
  const crr =
    state.legalBalls > 0 ? ((state.runs / state.legalBalls) * 6).toFixed(2) : "0.00";
  const rrr =
    needed !== null && ballsLeft > 0
      ? ((needed / ballsLeft) * 6).toFixed(2)
      : null;

  const last6 = recentEvents.slice(-6);

  const cycleNextScenario = () => {
    const idx = scenarios.findIndex((s) => s.id === scenario.id);
    const next = scenarios[(idx + 1) % scenarios.length];
    onSelectScenario(next.id);
  };

  return (
    <section
      aria-label="Live Scoreboard and Replay Controls"
      className="broadcast-card rounded-3xl border border-white/10 p-4"
    >
      {/* Broadcast Scoreboard Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-500/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
              {state.isComplete ? "Final" : "Live Sim"}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {batTeam.name} vs {bowlTeam.name}
            </span>
          </div>

          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-4xl tracking-wide text-white leading-none">
              {batTeam.shortName} {state.runs}/{state.wickets}
            </span>
            <span className="font-mono text-xs sm:text-sm text-slate-300">
              ({currentEvent.overLabel} / 20 ov)
            </span>
            <span className="hidden sm:inline rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              CRR {crr}
              {rrr ? ` · RRR ${rrr}` : ""}
            </span>
          </div>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onOpenScorecard}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-pitch-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-lime-electric/50 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
            >
              <ClipboardList className="h-3 w-3 text-lime-electric" />
              <span>Scorecard</span>
            </button>
            <div className="inline-block rounded-lg bg-lime-electric/15 border border-lime-electric/30 px-2.5 py-1 font-mono text-xs font-bold text-lime-electric">
              {state.resultText
                ? state.resultText
                : needed !== null
                ? `NEED ${needed} OFF ${ballsLeft}B`
                : `TARGET ${state.target ?? "-"}`}
            </div>
          </div>
          <div className="mt-1 text-[11px] text-slate-300">
            <span className="font-semibold text-white">{strikerName}</span>{" "}
            {strikerStat?.runs ?? 0}* ({strikerStat?.balls ?? 0}) ·{" "}
            <span className="text-slate-400">
              {bowlerName} {bowlerStat?.wickets ?? 0}/{bowlerStat?.runs ?? 0}
            </span>
          </div>
          <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-mono text-amber-300">
            <Trophy className="h-2.5 w-2.5" />
            <span>
              Fantasy: {fantasyScore.combinedTotal} pts (C: {fantasyScore.captain.totalPoints} · VC: {fantasyScore.viceCaptain.totalPoints})
            </span>
          </div>
        </div>
      </div>

      {/* Last 6 balls strip + latest commentary */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1 shrink-0" aria-label="Last 6 deliveries">
          {last6.map((b) => {
            const label = b.wicket
              ? "W"
              : b.runsOffBat === 6
              ? "6"
              : b.runsOffBat === 4
              ? "4"
              : b.runs === 0
              ? "•"
              : `${b.runs}`;
            const cls = b.wicket
              ? "bg-rose-500 text-white shadow-[0_0_10px_rgba(255,42,85,0.45)]"
              : b.runsOffBat === 6
              ? "bg-lime-electric text-pitch-950 shadow-[0_0_10px_rgba(198,255,0,0.35)]"
              : b.runsOffBat === 4
              ? "bg-sky-400 text-pitch-950"
              : "bg-pitch-800 text-slate-300 border border-white/10";
            return (
              <span
                key={b.id}
                className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] font-bold ${cls}`}
              >
                {label}
              </span>
            );
          })}
        </div>

        <div className="min-w-0 flex-1 rounded-xl border border-white/10 bg-pitch-950/80 px-3 py-1.5 text-xs text-slate-200 truncate">
          {currentEvent.commentary}
        </div>
      </div>

      {/* Scrubber */}
      <div className="mt-3 flex items-center gap-2">
        <span className="w-9 font-mono text-[10px] text-slate-400">
          {currentEvent.overLabel}
        </span>
        <input
          type="range"
          min={0}
          max={scenario.events.length - 1}
          value={currentIndex}
          onChange={(e) => onScrub(Number.parseInt(e.target.value, 10))}
          aria-label="Scrub match timeline"
          className="h-1.5 flex-1 cursor-pointer accent-lime-electric"
        />
        <span className="w-9 text-right font-mono text-[10px] text-slate-400">
          20.0
        </span>
      </div>

      {/* Playback controls + Scenario Pills */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause simulation" : "Play simulation"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lime-electric px-3.5 py-1.5 text-xs font-bold text-pitch-950 shadow hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-white"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart scenario"
            className="rounded-xl border border-white/15 bg-pitch-800 p-1.5 text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center rounded-xl border border-white/15 bg-pitch-950 p-0.5">
            {([1, 4, 10] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                aria-pressed={speed === s}
                className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                  speed === s
                    ? "bg-pitch-700 text-lime-electric"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* Scenario Pills + Quick Switch */}
        <div className="flex flex-wrap items-center gap-1.5">
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectScenario(s.id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                s.id === scenario.id
                  ? "border-lime-electric/60 bg-lime-electric/15 text-lime-electric"
                  : "border-white/10 bg-pitch-950/80 text-slate-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {s.title}
            </button>
          ))}

          <button
            type="button"
            onClick={cycleNextScenario}
            className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20 focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <Shuffle className="h-3 w-3" />
            <span>Try a different match</span>
          </button>
        </div>
      </div>
    </section>
  );
}
