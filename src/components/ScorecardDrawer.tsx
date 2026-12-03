"use client";

import React from "react";
import { ClipboardList, X } from "lucide-react";
import { getTeamById } from "@/lib/sim/teams";
import type { MatchState, UserStakes } from "@/lib/types";

interface ScorecardDrawerProps {
  open: boolean;
  state: MatchState;
  stakes: UserStakes;
  onClose: () => void;
}

export function ScorecardDrawer({
  open,
  state,
  stakes,
  onClose
}: ScorecardDrawerProps) {
  if (!open) return null;

  const batTeam = getTeamById(state.battingTeamId);
  const bowlTeam = getTeamById(state.bowlingTeamId);

  const batters = batTeam.players
    .map((p) => ({
      player: p,
      stat: state.batterStats[p.id]
    }))
    .filter((item) => item.stat && (item.stat.balls > 0 || item.stat.out || item.player.id === state.strikerId || item.player.id === state.nonStrikerId));

  const bowlers = bowlTeam.players
    .map((p) => ({
      player: p,
      stat: state.bowlerStats[p.id]
    }))
    .filter((item) => item.stat && item.stat.balls > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Live Match Scorecard"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-3xl border border-white/15 bg-pitch-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-lime-electric" />
            <div>
              <h2 className="font-display text-2xl tracking-wide text-white leading-none">
                {batTeam.name} {state.runs}/{state.wickets}
              </h2>
              <p className="text-[11px] text-slate-400">
                vs {bowlTeam.name} · Target {state.target ?? "-"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scorecard"
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
          {/* Batting Table */}
          <div>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Batting
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-pitch-950/75">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Batter</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">B</th>
                    <th className="px-2 py-2 text-right">4s</th>
                    <th className="px-2 py-2 text-right">6s</th>
                    <th className="px-3 py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {batters.map(({ player, stat }) => {
                    const isStriker = player.id === state.strikerId;
                    const isNonStriker = player.id === state.nonStrikerId;
                    const isCap = player.id === stakes.captainId;
                    const isVc = player.id === stakes.viceCaptainId;
                    const sr =
                      stat.balls > 0
                        ? ((stat.runs / stat.balls) * 100).toFixed(0)
                        : "0";
                    return (
                      <tr
                        key={player.id}
                        className={isStriker ? "bg-lime-electric/5" : ""}
                      >
                        <td className="px-3 py-2 font-medium text-slate-100">
                          <span>{player.shortName}</span>
                          {isStriker && (
                            <span className="ml-1 text-lime-electric">*</span>
                          )}
                          {!stat.out && (isStriker || isNonStriker) ? (
                            <span className="ml-1.5 text-[10px] text-emerald-400">
                              not out
                            </span>
                          ) : stat.out ? (
                            <span className="ml-1.5 text-[10px] text-slate-500">
                              out
                            </span>
                          ) : null}
                          {isCap && (
                            <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                              C
                            </span>
                          )}
                          {isVc && (
                            <span className="ml-1.5 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-300">
                              VC
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right font-mono font-bold text-white">
                          {stat.runs}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-slate-400">
                          {stat.balls}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-slate-300">
                          {stat.fours}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-slate-300">
                          {stat.sixes}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-400">
                          {sr}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bowling Table */}
          <div>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Bowling
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-pitch-950/75">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Bowler</th>
                    <th className="px-2 py-2 text-right">O</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">W</th>
                    <th className="px-3 py-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {bowlers.map(({ player, stat }) => {
                    const oversStr = `${Math.floor(stat.balls / 6)}.${stat.balls % 6}`;
                    const econ =
                      stat.balls > 0
                        ? ((stat.runs / stat.balls) * 6).toFixed(1)
                        : "0.0";
                    return (
                      <tr
                        key={player.id}
                        className={
                          player.id === state.bowlerId ? "bg-sky-500/5" : ""
                        }
                      >
                        <td className="px-3 py-2 font-medium text-slate-100">
                          {player.shortName}
                          {player.id === state.bowlerId && (
                            <span className="ml-1 text-sky-400">*</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-slate-300">
                          {oversStr}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-slate-300">
                          {stat.runs}
                        </td>
                        <td className="px-2 py-2 text-right font-mono font-bold text-lime-electric">
                          {stat.wickets}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-400">
                          {econ}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

