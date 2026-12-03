import { NextResponse } from "next/server";
import { PERSONAS } from "@/lib/personas";
import { generateFallbackCatchup } from "@/lib/fallbacks";
import { SimulatedMatchFeed } from "@/lib/sim";
import { runLlmWithFallback } from "@/lib/server/llmOrchestrator";
import { getClientIp, overallRateLimiter } from "@/lib/server/rateLimit";
import {
  readJsonBodySafe,
  sanitizeMatchContext,
  sanitizePersona
} from "@/lib/server/validation";
import type { ScenarioId } from "@/lib/types";

export const runtime = "nodejs";

const VALID_SCENARIOS: ScenarioId[] = [
  "last-over-thriller",
  "top-order-collapse",
  "snooze-fest"
];

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const parsed = await readJsonBodySafe(req, 64 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }

  const oversRaw = parsed.data.oversAway;
  const oversAway: 2 | 5 | 10 =
    oversRaw === 2 || oversRaw === 5 || oversRaw === 10 ? oversRaw : 5;
  const personaId = sanitizePersona(parsed.data.persona);
  const context = sanitizeMatchContext(parsed.data.matchContext);
  if (!context) {
    return NextResponse.json({ error: "Invalid matchContext" }, { status: 400 });
  }

  const scenarioRaw = parsed.data.scenarioId;
  const scenarioId: ScenarioId =
    typeof scenarioRaw === "string" && VALID_SCENARIOS.includes(scenarioRaw as ScenarioId)
      ? (scenarioRaw as ScenarioId)
      : "last-over-thriller";

  const idxRaw = parsed.data.currentIndex;
  const scenario = SimulatedMatchFeed.getScenario(scenarioId);
  const currentIndex =
    typeof idxRaw === "number" && Number.isInteger(idxRaw)
      ? Math.max(0, Math.min(idxRaw, scenario.events.length - 1))
      : scenario.initialLiveIndex;

  const ballsLookback = oversAway * 6;
  const startIdx = Math.max(0, currentIndex - ballsLookback + 1);
  const eventsWindow = scenario.events.slice(startIdx, currentIndex + 1);

  const fallbackText = generateFallbackCatchup({
    oversAway,
    personaId,
    eventsWindow,
    latestContext: context
  });

  const limit = overallRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { text: fallbackText, source: "fallback", rateLimited: true },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const persona = PERSONAS[personaId];
  const totalRuns = eventsWindow.reduce((sum, e) => sum + e.runs, 0);
  const wicketsLost = eventsWindow.filter((e) => e.wicket).length;
  const keyHighlights = eventsWindow
    .filter((e) => e.wicket || e.runsOffBat >= 4 || e.tags.includes("DRS") || e.tags.includes("MILESTONE"))
    .slice(-8)
    .map((e) => `${e.overLabel}: ${e.commentary}`)
    .join(" | ");

  const userPrompt = [
    `Deliver a ~40-word spoken "Catch Me Up" summary for a fan who was away for the last ${oversAway} overs.`,
    `Strict facts ONLY (do NOT invent anything):`,
    `- Last ${oversAway} overs summary: ${totalRuns} runs scored, ${wicketsLost} wickets fell across ${eventsWindow.length} balls.`,
    `- Key highlights: ${keyHighlights || "Quiet singles and dots only."}`,
    `- Current score: ${context.battingTeam} ${context.runs}/${context.wickets} (${context.overs} ov). Target: ${context.target ?? "N/A"}. Balls left: ${context.ballsLeft}. Win Prob: ${context.winProb}%.`,
    `- Current batters/bowler: ${context.strikerName} (${context.strikerRuns}* off ${context.strikerBalls}) facing ${context.bowlerName}.`,
    `Keep it around 35-45 words, conversational for voice playback.`
  ].join("\n");

  const result = await runLlmWithFallback({
    systemPrompt: persona.systemPrompt,
    userPrompt,
    fallbackText,
    maxOutputTokens: 140,
    temperature: 0.4
  });

  return NextResponse.json({
    text: result.text.replace(/\n+/g, " ").trim(),
    source: result.source
  });
}

