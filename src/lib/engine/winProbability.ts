import type { MatchState } from "@/lib/types";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/**
 * Transparent T20 Win Probability model for the batting team.
 * Returns an integer in [1, 99].
 *
 * - 2nd innings (chase): compares resource-adjusted expected runs vs runs required,
 *   blended with required-run-rate vs current-run-rate pressure and wickets in hand.
 * - 1st innings: compares projected total against T20 par score (168).
 */
export function winProbability(state: MatchState): number {
  const ballsLeft = Math.max(0, 120 - state.legalBalls);
  const wicketsInHand = Math.max(0, 10 - state.wickets);

  if (state.innings === 2 && state.target !== null) {
    const runsRequired = state.target - state.runs;
    if (runsRequired <= 0) return 99;
    if (ballsLeft <= 0 || wicketsInHand <= 0) return 1;

    const rrr = (runsRequired / ballsLeft) * 6;
    const crr = state.legalBalls > 0 ? (state.runs / state.legalBalls) * 6 : 7.5;

    // Effective scoring capacity scales sublinearly with wickets in hand and phase
    const wicketFactor = Math.pow(wicketsInHand / 10, 0.42);
    const deathBoost = ballsLeft <= 24 ? (1 - ballsLeft / 24) * 3.4 + 1.4 : 0;
    const baseRate = 7.8 + 0.28 * clamp(crr - 7.8, -2.5, 4.5);
    const expectedRPO = (baseRate + deathBoost) * wicketFactor + 2.2 * wicketFactor;
    const expectedRemainingRuns = (ballsLeft / 6) * expectedRPO;

    // Margin in runs normalized by T20 uncertainty
    const stdDev = Math.max(8.5, Math.sqrt(ballsLeft) * 2.4);
    const zRuns = (expectedRemainingRuns - runsRequired) / stdDev;

    // Rate pressure term
    const zRate = ((expectedRPO - rrr) / 5.5) * (wicketsInHand >= 3 ? 1 : 0.7);
    const prob = sigmoid(zRuns * 1.25 + zRate * 0.55) * 100;

    return Math.round(clamp(prob, 1, 99));
  }

  // First innings: projected score vs par (168)
  const oversPlayed = state.legalBalls / 6;
  const currentRPO = oversPlayed > 0 ? state.runs / oversPlayed : 8.0;
  const wicketFactor = Math.pow(wicketsInHand / 10, 0.55);
  const projectedRemainingRPO = (8.4 * wicketFactor + currentRPO * 0.35) * (ballsLeft <= 24 ? 1.15 : 1.0);
  const projectedTotal = state.runs + (ballsLeft / 6) * projectedRemainingRPO;
  const parScore = 168;
  const z = (projectedTotal - parScore) / 18;
  return Math.round(clamp(sigmoid(z) * 100, 1, 99));
}

