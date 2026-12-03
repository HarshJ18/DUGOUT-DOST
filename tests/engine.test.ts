import { describe, expect, it } from "vitest";
import {
  computeFantasyPoints,
  detectMoments,
  dramaScore,
  mapEmotion,
  verdictWithHysteresis,
  winProbability
} from "@/lib/engine";
import { SimulatedMatchFeed } from "@/lib/sim";
import type { MatchState, UserStakes } from "@/lib/types";

const BASE_STAKES: UserStakes = {
  favoriteTeamId: "mm",
  captainId: "mm-3",
  viceCaptainId: "mm-4"
};

function makeChaseState(overrides: Partial<MatchState> = {}): MatchState {
  return {
    scenarioId: "last-over-thriller",
    innings: 2,
    battingTeamId: "mm",
    bowlingTeamId: "dd",
    runs: 150,
    wickets: 4,
    legalBalls: 102,
    target: 180,
    strikerId: "mm-3",
    nonStrikerId: "mm-4",
    bowlerId: "dd-8",
    batterStats: {
      "mm-3": { runs: 44, balls: 28, fours: 4, sixes: 2, out: false },
      "mm-4": { runs: 22, balls: 15, fours: 2, sixes: 1, out: false }
    },
    bowlerStats: {},
    hatTrickPending: false,
    isComplete: false,
    resultText: null,
    ...overrides
  };
}

describe("winProbability", () => {
  it("clamps to 99 when chase target is reached and 1 when balls exhausted", () => {
    const won = makeChaseState({ runs: 180, target: 180 });
    expect(winProbability(won)).toBe(99);

    const lostBalls = makeChaseState({ runs: 165, target: 180, legalBalls: 120 });
    expect(winProbability(lostBalls)).toBe(1);

    const lostAllOut = makeChaseState({ runs: 165, target: 180, wickets: 10 });
    expect(winProbability(lostAllOut)).toBe(1);
  });

  it("produces balanced mid-range probability in a tight chase and supports 1st innings", () => {
    const tight = makeChaseState({ runs: 172, target: 186, legalBalls: 114, wickets: 5 });
    const p = winProbability(tight);
    expect(p).toBeGreaterThan(20);
    expect(p).toBeLessThan(75);

    const firstInnings = makeChaseState({
      innings: 1,
      target: null,
      runs: 110,
      wickets: 2,
      legalBalls: 72
    });
    const p1 = winProbability(firstInnings);
    expect(p1).toBeGreaterThanOrEqual(1);
    expect(p1).toBeLessThanOrEqual(99);
  });
});

describe("dramaScore & stakes boost", () => {
  it("applies up to +25 stakes boost when favorite team is in a close match and captain is on strike", () => {
    const scenario = SimulatedMatchFeed.getScenario("last-over-thriller");
    const idx = 115; // final over thriller ball
    const ev = scenario.events[idx];
    const prev = scenario.events[idx - 1];
    const recent = scenario.events.slice(idx - 8, idx + 1);

    const neutralStakes: UserStakes = {
      favoriteTeamId: "none",
      captainId: "none-1",
      viceCaptainId: "none-2"
    };
    const activeStakes: UserStakes = {
      favoriteTeamId: ev.stateAfter.battingTeamId,
      captainId: ev.stateAfter.strikerId,
      viceCaptainId: ev.stateAfter.nonStrikerId
    };

    const resNeutral = dramaScore(prev.stateAfter, ev.stateAfter, recent, neutralStakes);
    const resBoosted = dramaScore(prev.stateAfter, ev.stateAfter, recent, activeStakes);

    expect(resBoosted.breakdown.stakesBoost).toBeGreaterThan(0);
    expect(resBoosted.breakdown.stakesBoost).toBeLessThanOrEqual(25);
    expect(resBoosted.breakdown.stakesReason).toContain("Captain");
    expect(resBoosted.score).toBeGreaterThanOrEqual(resNeutral.score);
  });

  it("keeps snooze-fest in IGNORE (<25) territory", () => {
    const snooze = SimulatedMatchFeed.getScenario("snooze-fest");
    const idx = 75;
    const ev = snooze.events[idx];
    const prev = snooze.events[idx - 1];
    const recent = snooze.events.slice(idx - 10, idx + 1);

    const res = dramaScore(prev.stateAfter, ev.stateAfter, recent, BASE_STAKES);
    expect(res.score).toBeLessThan(25);
  });
});

describe("verdictWithHysteresis", () => {
  it("escalates immediately at thresholds and prevents flicker on minor dips", () => {
    expect(verdictWithHysteresis(20, null)).toBe("IGNORE");
    expect(verdictWithHysteresis(25, "IGNORE")).toBe("GLANCE");
    expect(verdictWithHysteresis(55, "GLANCE")).toBe("WATCH NOW");
    expect(verdictWithHysteresis(80, "WATCH NOW")).toBe("DROP EVERYTHING");

    // Hysteresis holds current tier within 4-point band
    expect(verdictWithHysteresis(77, "DROP EVERYTHING")).toBe("DROP EVERYTHING");
    expect(verdictWithHysteresis(74, "DROP EVERYTHING")).toBe("WATCH NOW");
    expect(verdictWithHysteresis(52, "WATCH NOW")).toBe("WATCH NOW");
    expect(verdictWithHysteresis(50, "WATCH NOW")).toBe("GLANCE");
  });
});

describe("mapEmotion & detectMoments", () => {
  it("maps GUTTED on captain dismissal, SHOCKED on big swing, and detects collapse moments", () => {
    const collapse = SimulatedMatchFeed.getScenario("top-order-collapse");
    const winProbs = collapse.events.map((e) => winProbability(e.stateAfter));
    const moments = detectMoments(collapse.events, winProbs, BASE_STAKES);
    expect(moments.some((m) => m.tag === "COLLAPSE")).toBe(true);

    const wicketEvent = collapse.events[7];
    const gutted = mapEmotion({
      verdict: "WATCH NOW",
      prevVerdict: "GLANCE",
      recentEvents: [wicketEvent],
      winProbDelta6: -10,
      userStakes: {
        favoriteTeamId: wicketEvent.stateAfter.battingTeamId,
        captainId: wicketEvent.dismissedBatterId ?? "dd-1",
        viceCaptainId: "dd-2"
      }
    });
    expect(gutted.emotion).toBe("GUTTED");

    const shocked = mapEmotion({
      verdict: "WATCH NOW",
      prevVerdict: "WATCH NOW",
      recentEvents: [collapse.events[16]],
      winProbDelta6: 22,
      userStakes: { favoriteTeamId: "none", captainId: "x", viceCaptainId: "y" }
    });
    expect(shocked.emotion).toBe("SHOCKED");

    const dismissed = mapEmotion({
      verdict: "IGNORE",
      prevVerdict: "GLANCE",
      recentEvents: [collapse.events[0]],
      winProbDelta6: 0,
      userStakes: { favoriteTeamId: "none", captainId: "x", viceCaptainId: "y" }
    });
    expect(dismissed.emotion).toBe("CHILL");
    expect(dismissed.actionHint).toBe("dismiss");
  });
});

describe("computeFantasyPoints", () => {
  it("calculates 2x Captain and 1.5x Vice-Captain fantasy points from match stats", () => {
    const state = makeChaseState();
    // mm-3 has 44 runs, 4 fours (+4), 2 sixes (+4) => base 52 * 2 = 104
    // mm-4 has 22 runs, 2 fours (+2), 1 six (+2) => base 26 * 1.5 = 39
    const res = computeFantasyPoints(state, BASE_STAKES);
    expect(res.captain.totalPoints).toBe(104);
    expect(res.viceCaptain.totalPoints).toBe(39);
    expect(res.combinedTotal).toBe(143);
  });
});

