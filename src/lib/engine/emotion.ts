import type {
  BallEvent,
  EmotionActionHint,
  EmotionState,
  UserStakes,
  Verdict
} from "@/lib/types";
import { verdictRank } from "./verdict";

export interface EmotionResult {
  emotion: EmotionState;
  actionHint: EmotionActionHint;
}

/**
 * Maps current verdict, recent ball events, win-probability swing, and user stakes
 * to one of the 6 avatar emotions plus an optional one-shot animation hint.
 */
export function mapEmotion(params: {
  verdict: Verdict;
  prevVerdict: Verdict | null;
  recentEvents: BallEvent[];
  winProbDelta6: number;
  userStakes: UserStakes;
}): EmotionResult {
  const { verdict, prevVerdict, recentEvents, winProbDelta6, userStakes } = params;
  const last2 = recentEvents.slice(-2);
  const latest = recentEvents[recentEvents.length - 1];

  // Action hints for special transitions / controversy
  let actionHint: EmotionActionHint = "none";
  if (prevVerdict && prevVerdict !== "IGNORE" && verdict === "IGNORE") {
    actionHint = "dismiss";
  } else if (latest?.tags.includes("CONTROVERSY")) {
    actionHint = "angry";
  }

  // Wicket of user's favorite team batter or Captain/VC in last 2 balls -> GUTTED
  const userBatterDismissed = last2.some((e) => {
    if (!e.wicket || !e.dismissedBatterId) return false;
    const isStakesPlayer =
      e.dismissedBatterId === userStakes.captainId ||
      e.dismissedBatterId === userStakes.viceCaptainId;
    const isFavTeamBatting = e.stateAfter.battingTeamId === userStakes.favoriteTeamId;
    return isStakesPlayer || isFavTeamBatting;
  });

  if (userBatterDismissed) {
    return { emotion: "GUTTED", actionHint };
  }

  // Unexpected big swing (>= 18% in 6 balls) or hat-trick ball wicket -> SHOCKED
  if (
    Math.abs(winProbDelta6) >= 18 ||
    (latest?.wicket && latest.tags.includes("HATTRICK_BALL"))
  ) {
    return { emotion: "SHOCKED", actionHint };
  }

  // Base mapping by verdict
  let emotion: EmotionState = "CHILL";
  switch (verdict) {
    case "IGNORE":
      emotion = "CHILL";
      break;
    case "GLANCE":
      emotion = "CURIOUS";
      break;
    case "WATCH NOW":
      emotion = "TENSE";
      break;
    case "DROP EVERYTHING":
      emotion = "HYPED";
      break;
  }

  // If verdict escalated sharply by 2+ tiers in one jump, show SHOCKED briefly
  if (prevVerdict && verdictRank(verdict) - verdictRank(prevVerdict) >= 2) {
    emotion = "SHOCKED";
  }

  return { emotion, actionHint };
}

