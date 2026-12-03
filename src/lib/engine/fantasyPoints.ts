import type { MatchState, UserStakes } from "@/lib/types";
import { getPlayerById } from "@/lib/sim/teams";

export interface PlayerFantasyBreakdown {
  playerId: string;
  name: string;
  basePoints: number;
  multiplier: number;
  totalPoints: number;
}

export interface FantasyScoreResult {
  captain: PlayerFantasyBreakdown;
  viceCaptain: PlayerFantasyBreakdown;
  combinedTotal: number;
}

function calcPlayerBasePoints(state: MatchState, playerId: string): number {
  let pts = 0;
  const bat = state.batterStats[playerId];
  if (bat) {
    pts += bat.runs;
    pts += bat.fours * 1;
    pts += bat.sixes * 2;
    if (bat.runs >= 100) pts += 16;
    else if (bat.runs >= 50) pts += 8;
  }
  const bowl = state.bowlerStats[playerId];
  if (bowl) {
    pts += bowl.wickets * 25;
  }
  return pts;
}

/**
 * Computes live T20 fantasy points for the user's Captain (2x) and Vice-Captain (1.5x).
 */
export function computeFantasyPoints(
  state: MatchState,
  stakes: UserStakes
): FantasyScoreResult {
  const capBase = calcPlayerBasePoints(state, stakes.captainId);
  const vcBase = calcPlayerBasePoints(state, stakes.viceCaptainId);

  const capTotal = Math.round(capBase * 2);
  const vcTotal = Math.round(vcBase * 1.5);

  return {
    captain: {
      playerId: stakes.captainId,
      name: getPlayerById(stakes.captainId)?.shortName ?? "Captain",
      basePoints: capBase,
      multiplier: 2,
      totalPoints: capTotal
    },
    viceCaptain: {
      playerId: stakes.viceCaptainId,
      name: getPlayerById(stakes.viceCaptainId)?.shortName ?? "Vice-Captain",
      basePoints: vcBase,
      multiplier: 1.5,
      totalPoints: vcTotal
    },
    combinedTotal: capTotal + vcTotal
  };
}

