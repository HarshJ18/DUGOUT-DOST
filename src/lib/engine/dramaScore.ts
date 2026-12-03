import type {
  BallEvent,
  DramaBreakdown,
  DramaResult,
  MatchState,
  UserStakes
} from "@/lib/types";
import { getTeamById } from "@/lib/sim/teams";
import { winProbability } from "./winProbability";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes the 0-100 Drama Score from match momentum, wickets, boundaries,
 * required-rate pressure, death-over multiplier, milestone proximity,
 * and personalized user stakes (up to +25).
 */
export function dramaScore(
  prevState: MatchState | null,
  state: MatchState,
  recentEvents: BallEvent[],
  userStakes: UserStakes
): DramaResult {
  const currentProb = winProbability(state);
  const last6 = recentEvents.slice(-6);
  const last2 = recentEvents.slice(-2);

  // 1. |Delta win prob| over last 6 balls (or vs prevState if recentEvents sparse)
  let winProbSwing = 0;
  if (last6.length > 0) {
    const firstState = last6[0].stateAfter;
    const probs = last6.map((e) => winProbability(e.stateAfter));
    const minP = Math.min(...probs, prevState ? winProbability(prevState) : winProbability(firstState));
    const maxP = Math.max(...probs, prevState ? winProbability(prevState) : winProbability(firstState));
    const netDelta = Math.abs(currentProb - winProbability(firstState));
    const swing = Math.max(netDelta, maxP - minP);
    winProbSwing = clamp(Math.round(swing * 1.15), 0, 30);
  } else if (prevState) {
    winProbSwing = clamp(Math.round(Math.abs(currentProb - winProbability(prevState)) * 1.2), 0, 30);
  }

  // 2. Wicket impact in last 2 balls (+ recent cluster)
  const wicketsLast2 = last2.filter((e) => e.wicket).length;
  const wicketsLast12 = recentEvents.slice(-12).filter((e) => e.wicket).length;
  let wicketImpact = 0;
  if (wicketsLast2 >= 2) wicketImpact = 26;
  else if (wicketsLast2 === 1) wicketImpact = 18;
  else if (wicketsLast12 >= 3) wicketImpact = 14;
  else if (wicketsLast12 >= 2) wicketImpact = 7;

  // 3. Boundary cluster in last 6 balls
  const boundariesLast6 = last6.filter((e) => e.runsOffBat === 4 || e.runsOffBat === 6).length;
  const sixesLast6 = last6.filter((e) => e.runsOffBat === 6).length;
  const boundaryCluster = clamp(boundariesLast6 * 4 + sixesLast6 * 2, 0, 14);

  // 4. Required-rate & closeness pressure
  const closeness = 1 - Math.abs(currentProb - 50) / 50; // 1.0 at 50%, 0.0 at 0%/100%
  let rrrPressure = 0;
  if (state.innings === 2 && state.target !== null && !state.isComplete) {
    const ballsLeft = Math.max(1, 120 - state.legalBalls);
    const runsReq = Math.max(0, state.target - state.runs);
    const rrr = (runsReq / ballsLeft) * 6;
    if (rrr >= 8 && rrr <= 18 && currentProb >= 10 && currentProb <= 90) {
      rrrPressure = clamp(Math.round((rrr - 6) * 1.1), 0, 10);
    }
  }
  const pressure = clamp(Math.round(closeness * 14) + rrrPressure, 0, 20);

  // 5. Milestone proximity (within 10 of 50/100, or hat-trick chance)
  let milestoneProximity = 0;
  const isDeadOneSided = currentProb >= 88 || currentProb <= 12;
  const strikerRuns = state.batterStats[state.strikerId]?.runs ?? 0;
  const nonStrikerRuns = state.batterStats[state.nonStrikerId]?.runs ?? 0;
  const nearMilestone = [strikerRuns, nonStrikerRuns].some(
    (r) => (r >= 40 && r < 50) || (r >= 90 && r < 100) || (r >= 50 && r <= 53) || (r >= 100 && r <= 103)
  );
  if (nearMilestone && !isDeadOneSided) milestoneProximity += 7;
  if (state.hatTrickPending) milestoneProximity += 12;
  const latestEvent = recentEvents[recentEvents.length - 1];
  if (latestEvent?.tags.includes("DRS") || latestEvent?.tags.includes("CONTROVERSY")) {
    milestoneProximity += 7;
  }
  milestoneProximity = clamp(milestoneProximity, 0, 16);

  // 6. Final-3-overs multiplier (when chase is still alive)
  const oversDone = state.legalBalls / 6;
  const deathMultiplierApplied = oversDone >= 17 && currentProb >= 8 && currentProb <= 92 && !state.isComplete;
  const baseRaw =
    winProbSwing + wicketImpact + boundaryCluster + pressure + milestoneProximity;
  const baseWithDeath = deathMultiplierApplied ? Math.round(baseRaw * 1.22) : baseRaw;

  // 7. User Stakes Boost (up to +25)
  const isCloseState = currentProb >= 22 && currentProb <= 78;
  const favoritePlaying =
    state.battingTeamId === userStakes.favoriteTeamId ||
    state.bowlingTeamId === userStakes.favoriteTeamId;

  const captainOnStrike = state.strikerId === userStakes.captainId;
  const captainBowling = state.bowlerId === userStakes.captainId;
  const captainInvolvedLast2 = last2.some(
    (e) =>
      e.batterId === userStakes.captainId ||
      e.bowlerId === userStakes.captainId ||
      e.dismissedBatterId === userStakes.captainId
  );

  const vcOnStrike = state.strikerId === userStakes.viceCaptainId;
  const vcBowling = state.bowlerId === userStakes.viceCaptainId;
  const vcInvolvedLast2 = last2.some(
    (e) =>
      e.batterId === userStakes.viceCaptainId ||
      e.bowlerId === userStakes.viceCaptainId ||
      e.dismissedBatterId === userStakes.viceCaptainId
  );

  let stakesBoost = 0;
  const reasons: string[] = [];

  if (favoritePlaying && isCloseState) {
    stakesBoost += 9;
    const favName = getTeamById(userStakes.favoriteTeamId).shortName;
    reasons.push(`${favName} in a tight battle`);
  }

  // In dead/one-sided matches (winProb >= 86 or <= 14), suppress stakes noise so IGNORE stays IGNORE
  const liveRelevanceScale = currentProb >= 86 || currentProb <= 14 ? 0 : 1;

  if (captainOnStrike) {
    stakesBoost += Math.round(14 * liveRelevanceScale);
    if (liveRelevanceScale === 1) reasons.unshift("your Captain is on strike");
  } else if (captainBowling) {
    stakesBoost += Math.round(14 * liveRelevanceScale);
    if (liveRelevanceScale === 1) reasons.unshift("your Captain is bowling");
  } else if (captainInvolvedLast2) {
    stakesBoost += Math.round(11 * liveRelevanceScale);
    if (liveRelevanceScale === 1) reasons.unshift("your Captain was in the action");
  }

  if (vcOnStrike || vcBowling) {
    stakesBoost += Math.round(7 * liveRelevanceScale);
    if (reasons.length === 0 && liveRelevanceScale === 1) {
      reasons.push(vcOnStrike ? "your Vice-Captain is on strike" : "your Vice-Captain is bowling");
    }
  } else if (vcInvolvedLast2) {
    stakesBoost += Math.round(5 * liveRelevanceScale);
    if (reasons.length === 0 && liveRelevanceScale === 1) {
      reasons.push("your Vice-Captain is involved");
    }
  }

  stakesBoost = clamp(stakesBoost, 0, 25);
  const stakesReason =
    stakesBoost > 0 && reasons.length > 0
      ? `+${stakesBoost} because ${reasons[0]}`
      : stakesBoost > 0
      ? `+${stakesBoost} fantasy stakes active`
      : null;

  const totalScore = clamp(Math.round(baseWithDeath + stakesBoost), 0, 100);

  const breakdown: DramaBreakdown = {
    winProbSwing,
    wicketImpact,
    boundaryCluster,
    pressure,
    deathMultiplierApplied,
    milestoneProximity,
    stakesBoost,
    stakesReason
  };

  return { score: totalScore, breakdown };
}

