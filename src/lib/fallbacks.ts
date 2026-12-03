import type {
  BallEvent,
  DramaBreakdown,
  EmotionState,
  GlossaryEntry,
  PersonaId,
  Verdict
} from "@/lib/types";
import { PERSONAS } from "@/lib/personas";
import { searchGlossary } from "@/lib/glossary";

export interface MatchContextPayload {
  scenarioTitle: string;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  target: number | null;
  ballsLeft: number;
  winProb: number;
  dramaScore: number;
  verdict: Verdict;
  strikerName: string;
  strikerRuns: number;
  strikerBalls: number;
  bowlerName: string;
  breakdown?: DramaBreakdown;
  recentEvents: Array<{
    overLabel: string;
    batter: string;
    bowler: string;
    runs: number;
    wicket: boolean;
    tag: string;
    commentary: string;
  }>;
}

export function pickPersonaFallbackLine(
  personaId: PersonaId,
  emotion: EmotionState,
  seed: number
): string {
  const bank = PERSONAS[personaId]?.fallbackBank[emotion] ?? PERSONAS["gully-uncle"].fallbackBank.CHILL;
  const idx = Math.abs(seed) % bank.length;
  return bank[idx];
}

export function generateFallbackWhy(
  ctx: MatchContextPayload,
  personaId: PersonaId
): string {
  const needed = ctx.target !== null ? Math.max(0, ctx.target - ctx.runs) : null;
  const eq =
    needed !== null
      ? `${needed} needed off ${ctx.ballsLeft} balls`
      : `${ctx.runs}/${ctx.wickets} in ${ctx.overs} overs`;
  const stakesSuffix = ctx.breakdown?.stakesReason
    ? ` (${ctx.breakdown.stakesReason})`
    : "";

  switch (personaId) {
    case "gully-uncle": {
      if (ctx.verdict === "DROP EVERYTHING") {
        return `Arre kaam chhodo! ${eq}, win prob ${ctx.winProb}% pe hai${stakesSuffix}!`;
      }
      if (ctx.verdict === "WATCH NOW") {
        return `Tight scene hai boss: ${eq}, win prob ${ctx.winProb}%${stakesSuffix}.`;
      }
      if (ctx.verdict === "GLANCE") {
        return `Ek nazar daalo: ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets} (${eq})${stakesSuffix}.`;
      }
      return `Chai peeyo aaram se — ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets}, win prob ${ctx.winProb}%, zero tension.`;
    }
    case "nervous-mom": {
      if (ctx.verdict === "DROP EVERYTHING") {
        return `Hai Bhagwan! ${eq} and win odds at ${ctx.winProb}% — look right now${stakesSuffix}!`;
      }
      if (ctx.verdict === "WATCH NOW") {
        return `My heart is racing: ${eq}, ${ctx.battingTeam} at ${ctx.runs}/${ctx.wickets}${stakesSuffix}.`;
      }
      if (ctx.verdict === "GLANCE") {
        return `Beta just peek once: ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets} (${eq})${stakesSuffix}.`;
      }
      return `Safe to breathe: ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets}, win odds steady at ${ctx.winProb}%.`;
    }
    case "newbie-guide": {
      if (ctx.verdict === "DROP EVERYTHING") {
        return `Crunch time: ${eq} with ${ctx.winProb}% win odds — every single delivery swings the result${stakesSuffix}.`;
      }
      if (ctx.verdict === "WATCH NOW") {
        return `High leverage: ${eq} and ${10 - ctx.wickets} wickets left (${ctx.winProb}% odds)${stakesSuffix}.`;
      }
      if (ctx.verdict === "GLANCE") {
        return `Worth a peek: ${ctx.battingTeam} are ${ctx.runs}/${ctx.wickets} (${eq})${stakesSuffix}.`;
      }
      return `Low-leverage stretch: ${ctx.battingTeam} at ${ctx.runs}/${ctx.wickets} with ${ctx.winProb}% odds.`;
    }
    case "calm-analyst":
    default: {
      if (ctx.verdict === "DROP EVERYTHING") {
        return `Peak leverage: ${eq}, win probability ${ctx.winProb}%, drama ${ctx.dramaScore}/100${stakesSuffix}.`;
      }
      if (ctx.verdict === "WATCH NOW") {
        return `High volatility: ${eq}, win prob ${ctx.winProb}%${stakesSuffix}.`;
      }
      if (ctx.verdict === "GLANCE") {
        return `Moderate leverage: ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets} (${eq})${stakesSuffix}.`;
      }
      return `Low leverage: ${ctx.battingTeam} ${ctx.runs}/${ctx.wickets} (${ctx.winProb}% win prob).`;
    }
  }
}

export function generateFallbackCatchup(params: {
  oversAway: 2 | 5 | 10;
  personaId: PersonaId;
  eventsWindow: BallEvent[];
  latestContext: MatchContextPayload;
}): string {
  const { oversAway, personaId, eventsWindow, latestContext } = params;

  if (eventsWindow.length === 0) {
    return `You haven't missed anything yet — ${latestContext.battingTeam} are ${latestContext.runs}/${latestContext.wickets} at ${latestContext.overs} overs.`;
  }

  const totalRuns = eventsWindow.reduce((sum, e) => sum + e.runs, 0);
  const wicketsLost = eventsWindow.filter((e) => e.wicket).length;
  const fours = eventsWindow.filter((e) => e.runsOffBat === 4).length;
  const sixes = eventsWindow.filter((e) => e.runsOffBat === 6).length;
  const dismissedNames = eventsWindow
    .filter((e) => e.wicket)
    .map((e) => e.batter.split(" ").pop() ?? e.batter);

  const needed =
    latestContext.target !== null
      ? Math.max(0, latestContext.target - latestContext.runs)
      : null;
  const chaseNote =
    needed !== null
      ? `${needed} needed off ${latestContext.ballsLeft} balls`
      : `score is ${latestContext.runs}/${latestContext.wickets}`;

  const wicketNote =
    wicketsLost === 0
      ? "no wickets fell"
      : `${wicketsLost} wicket${wicketsLost > 1 ? "s" : ""} fell (${dismissedNames.slice(0, 2).join(", ")})`;

  const boundaryNote =
    fours + sixes > 0
      ? `${fours} four${fours === 1 ? "" : "s"} and ${sixes} six${sixes === 1 ? "" : "es"}`
      : "tight singles only";

  if (personaId === "gully-uncle") {
    return `Arre suno! Last ${oversAway} overs mein ${totalRuns} runs aaye, ${wicketNote}, aur ${boundaryNote} lage! Abhi ${latestContext.battingTeam} ${latestContext.runs}/${latestContext.wickets} pe hai — ${chaseNote}, win prob ${latestContext.winProb}%!`;
  }
  if (personaId === "nervous-mom") {
    return `Oh beta, in the last ${oversAway} overs they scored ${totalRuns} runs with ${boundaryNote}, and ${wicketNote}! Right now ${latestContext.battingTeam} are ${latestContext.runs}/${latestContext.wickets} with ${chaseNote} — my heart is at ${latestContext.winProb}%!`;
  }
  if (personaId === "newbie-guide") {
    return `Here's your ${oversAway}-over recap: ${totalRuns} runs scored (${boundaryNote}) and ${wicketNote}. Currently ${latestContext.battingTeam} are ${latestContext.runs}/${latestContext.wickets}, meaning ${chaseNote} with a ${latestContext.winProb}% win chance.`;
  }
  // Crisp analyst template
  return `Last ${oversAway} overs: ${totalRuns} runs, ${wicketNote}, ${boundaryNote}. ${latestContext.battingTeam} sit at ${latestContext.runs}/${latestContext.wickets} (${latestContext.overs} ov) — ${chaseNote}, win probability ${latestContext.winProb}%.`;
}

export function generateFallbackAsk(params: {
  question: string;
  personaId: PersonaId;
  context: MatchContextPayload;
}): { answer: string; glossaryMatches: GlossaryEntry[] } {
  const { question, personaId, context } = params;
  const q = question.toLowerCase();
  const glossaryMatches = searchGlossary(question, 2);

  // 1. Glossary / jargon explanation (especially great for Newbie Guide & DRS/powerplay questions)
  if (glossaryMatches.length > 0 && (q.includes("what") || q.includes("kya") || q.includes("mean") || q.includes("explain") || q.includes("how") || glossaryMatches[0])) {
    const top = glossaryMatches[0];
    const isJargonQuery =
      q.includes("kya") ||
      q.includes("what is") ||
      q.includes("what's") ||
      q.includes("explain") ||
      q.includes("define") ||
      q.includes("meaning") ||
      top.aliases.some((a) => q.includes(a));

    if (isJargonQuery) {
      if (personaId === "gully-uncle") {
        return {
          answer: `Arre simple hai! ${top.term}: ${top.simpleDefinition} Samjho jaise ${top.analogy.replace(/^Like\s+/i, "")}. Abhi match mein ${context.battingTeam} ${context.runs}/${context.wickets} pe hai.`,
          glossaryMatches
        };
      }
      if (personaId === "newbie-guide") {
        return {
          answer: `${top.term}: ${top.simpleDefinition} ${top.analogy} Right now ${context.battingTeam} are ${context.runs}/${context.wickets} (${context.winProb}% win odds).`,
          glossaryMatches
        };
      }
      return {
        answer: `${top.term} — ${top.simpleDefinition} (${top.analogy}) Live score: ${context.battingTeam} ${context.runs}/${context.wickets}.`,
        glossaryMatches
      };
    }
  }

  // 2. Score / win prob / who is batting / bowling / last ball
  if (q.includes("score") || q.includes("kitna") || q.includes("need") || q.includes("win") || q.includes("chase") || q.includes("status")) {
    const needed = context.target !== null ? Math.max(0, context.target - context.runs) : null;
    const eq = needed !== null ? `${needed} needed off ${context.ballsLeft} balls` : `total ${context.runs}/${context.wickets}`;
    return {
      answer: `${context.battingTeam} are ${context.runs}/${context.wickets} in ${context.overs} overs (${eq}). Win probability is ${context.winProb}% and Drama Meter says ${context.verdict}.`,
      glossaryMatches
    };
  }

  if (q.includes("bat") || q.includes("striker") || q.includes("bowl") || q.includes("who") || q.includes("kaun")) {
    return {
      answer: `On strike: ${context.strikerName} (${context.strikerRuns}* off ${context.strikerBalls} balls) facing ${context.bowlerName}. Score: ${context.battingTeam} ${context.runs}/${context.wickets}.`,
      glossaryMatches
    };
  }

  if (q.includes("last") || q.includes("happen") || q.includes("kya hua") || q.includes("missed") || q.includes("wicket")) {
    const last3 = context.recentEvents.slice(-3);
    if (last3.length > 0) {
      const summary = last3.map((e) => `${e.overLabel}: ${e.commentary}`).join(" | ");
      return {
        answer: `Latest action — ${summary}`,
        glossaryMatches
      };
    }
  }

  // 3. Out-of-context guard: never invent facts
  return {
    answer: `I don't have that info in the live match feed right now. Currently ${context.battingTeam} are ${context.runs}/${context.wickets} (${context.overs} ov, ${context.winProb}% win odds) with ${context.strikerName} facing ${context.bowlerName}.`,
    glossaryMatches
  };
}

