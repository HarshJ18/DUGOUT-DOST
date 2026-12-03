import { describe, expect, it } from "vitest";
import {
  generateFallbackAsk,
  generateFallbackCatchup,
  generateFallbackWhy,
  pickPersonaFallbackLine,
  type MatchContextPayload
} from "@/lib/fallbacks";
import { PERSONA_LIST } from "@/lib/personas";
import { SlidingWindowRateLimiter } from "@/lib/server/rateLimit";
import { SimulatedMatchFeed } from "@/lib/sim";
import type { EmotionState } from "@/lib/types";

const SAMPLE_CONTEXT: MatchContextPayload = {
  scenarioTitle: "Last-Over Thriller",
  battingTeam: "Mumbai Mariners",
  bowlingTeam: "Delhi Dynamos",
  runs: 172,
  wickets: 5,
  overs: "19.1",
  target: 186,
  ballsLeft: 5,
  winProb: 38,
  dramaScore: 88,
  verdict: "DROP EVERYTHING",
  strikerName: "Aarav Deshmukh",
  strikerRuns: 62,
  strikerBalls: 35,
  bowlerName: "Nitin Rawat",
  breakdown: {
    winProbSwing: 22,
    wicketImpact: 0,
    boundaryCluster: 8,
    pressure: 18,
    deathMultiplierApplied: true,
    milestoneProximity: 0,
    stakesBoost: 14,
    stakesReason: "+14 because your Captain is on strike"
  },
  recentEvents: [
    {
      overLabel: "19.1",
      batter: "Aarav Deshmukh",
      bowler: "Nitin Rawat",
      runs: 0,
      wicket: false,
      tag: "DOT",
      commentary: "19.1: Dot ball! 14 needed off 5"
    }
  ]
};

describe("SlidingWindowRateLimiter", () => {
  it("blocks requests exceeding the window quota and allows after window expires", () => {
    const limiter = new SlidingWindowRateLimiter(3, 10_000);
    const t0 = 1_000_000;

    expect(limiter.check("1.2.3.4", t0).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", t0 + 100).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", t0 + 200).allowed).toBe(true);

    const blocked = limiter.check("1.2.3.4", t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    // Separate IP is unaffected
    expect(limiter.check("9.9.9.9", t0 + 300).allowed).toBe(true);

    // After window passes, original IP is allowed again
    expect(limiter.check("1.2.3.4", t0 + 10_500).allowed).toBe(true);
  });
});

describe("Fallback generators & persona phrase banks", () => {
  it("provides 12+ fallback lines for every persona and emotion", () => {
    const emotions: EmotionState[] = [
      "CHILL",
      "CURIOUS",
      "TENSE",
      "HYPED",
      "SHOCKED",
      "GUTTED"
    ];

    for (const persona of PERSONA_LIST) {
      for (const emo of emotions) {
        expect(persona.fallbackBank[emo].length).toBeGreaterThanOrEqual(12);
      }
      expect(pickPersonaFallbackLine(persona.id, "HYPED", 5)).toBeTruthy();
    }
  });

  it("generates grounded why, catchup, and ask fallbacks without inventing facts", () => {
    const why = generateFallbackWhy(SAMPLE_CONTEXT, "gully-uncle");
    expect(why).toContain("14 needed off 5 balls");

    const scenario = SimulatedMatchFeed.getScenario("last-over-thriller");
    const windowEvents = scenario.events.slice(84, 96);
    const catchup = generateFallbackCatchup({
      oversAway: 2,
      personaId: "calm-analyst",
      eventsWindow: windowEvents,
      latestContext: SAMPLE_CONTEXT
    });
    expect(catchup).toContain("Last 2 overs");
    expect(catchup).toContain("172/5");

    const drsAsk = generateFallbackAsk({
      question: "yeh DRS kya hota hai?",
      personaId: "newbie-guide",
      context: SAMPLE_CONTEXT
    });
    expect(drsAsk.answer).toContain("DRS");
    expect(drsAsk.glossaryMatches.length).toBeGreaterThan(0);

    const unknownAsk = generateFallbackAsk({
      question: "What did the team eat for breakfast yesterday?",
      personaId: "calm-analyst",
      context: SAMPLE_CONTEXT
    });
    expect(unknownAsk.answer.toLowerCase()).toContain("don't have that info");
  });
});

