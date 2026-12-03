"use client";

import React from "react";
import { Shield, Star, Trophy, X } from "lucide-react";
import { TEAMS } from "@/lib/sim/teams";
import type { UserStakes } from "@/lib/types";

interface StakesSheetProps {
  open: boolean;
  stakes: UserStakes;
  onChangeStakes: (next: UserStakes) => void;
  onClose: () => void;
}

export function StakesSheet({
  open,
  stakes,
  onChangeStakes,
  onClose
}: StakesSheetProps) {
  if (!open) return null;

  const allPlayers = [...TEAMS[0].players, ...TEAMS[1].players];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="My Stakes Settings"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-white/15 bg-pitch-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-lime-electric" />
            <h2 className="font-display text-2xl tracking-wide text-white">
              MY MATCH STAKES
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stakes sheet"
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-400">
          Pick your side and fantasy Captain / Vice-Captain. The Drama Meter boosts up to +25 when your stakes are on the line!
        </p>

        {/* Favourite Team */}
        <div className="mt-4">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Shield className="h-3.5 w-3.5 text-sky-400" />
            Favourite Team
          </label>
          <div className="grid grid-cols-2 gap-2">
            {TEAMS.map((team) => {
              const selected = stakes.favoriteTeamId === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() =>
                    onChangeStakes({ ...stakes, favoriteTeamId: team.id })
                  }
                  className={`rounded-xl border px-3 py-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                    selected
                      ? "border-lime-electric bg-lime-electric/15 text-white"
                      : "border-white/10 bg-pitch-950 text-slate-300 hover:border-white/25"
                  }`}
                >
                  <div className="text-xs font-bold">{team.shortName}</div>
                  <div className="text-[11px] opacity-80">{team.name}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Captain */}
        <div className="mt-4">
          <label
            htmlFor="stakes-captain"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            <Star className="h-3.5 w-3.5 text-amber-400" />
            Fantasy Captain (2x)
          </label>
          <select
            id="stakes-captain"
            value={stakes.captainId}
            onChange={(e) => {
              const nextCap = e.target.value;
              const nextVc =
                nextCap === stakes.viceCaptainId
                  ? allPlayers.find((p) => p.id !== nextCap)?.id ?? stakes.viceCaptainId
                  : stakes.viceCaptainId;
              onChangeStakes({
                ...stakes,
                captainId: nextCap,
                viceCaptainId: nextVc
              });
            }}
            className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2.5 text-xs sm:text-sm text-white focus:border-lime-electric focus:outline-none"
          >
            {TEAMS.map((team) => (
              <optgroup key={team.id} label={team.name}>
                {team.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({team.shortName} · {p.role})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Vice-Captain */}
        <div className="mt-4">
          <label
            htmlFor="stakes-vc"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            <Star className="h-3.5 w-3.5 text-sky-400" />
            Fantasy Vice-Captain (1.5x)
          </label>
          <select
            id="stakes-vc"
            value={stakes.viceCaptainId}
            onChange={(e) =>
              onChangeStakes({ ...stakes, viceCaptainId: e.target.value })
            }
            className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2.5 text-xs sm:text-sm text-white focus:border-lime-electric focus:outline-none"
          >
            {TEAMS.map((team) => (
              <optgroup key={team.id} label={team.name}>
                {team.players
                  .filter((p) => p.id !== stakes.captainId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({team.shortName} · {p.role})
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-lime-electric py-2.5 text-sm font-bold text-pitch-950 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-white"
        >
          Save &amp; Apply Stakes
        </button>
      </div>
    </div>
  );
}

