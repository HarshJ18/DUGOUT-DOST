import { NextResponse } from "next/server";
import { PERSONAS } from "@/lib/personas";
import { generateFallbackWhy } from "@/lib/fallbacks";
import { runLlmWithFallback } from "@/lib/server/llmOrchestrator";
import { getClientIp, overallRateLimiter } from "@/lib/server/rateLimit";
import {
  readJsonBodySafe,
  sanitizeMatchContext,
  sanitizePersona
} from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const parsed = await readJsonBodySafe(req, 48 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }

  const personaId = sanitizePersona(parsed.data.persona);
  const context = sanitizeMatchContext(parsed.data.matchContext);
  if (!context) {
    return NextResponse.json({ error: "Invalid matchContext" }, { status: 400 });
  }

  const fallbackText = generateFallbackWhy(context, personaId);
  const limit = overallRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { text: fallbackText, source: "fallback", rateLimited: true },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const persona = PERSONAS[personaId];
  const recentSummary = context.recentEvents
    .slice(-5)
    .map((e) => `${e.overLabel}: ${e.commentary}`)
    .join(" | ");

  const userPrompt = [
    `Give ONE punchy sentence (max 22 words) explaining why the Drama Meter verdict is "${context.verdict}" (score ${context.dramaScore}/100).`,
    `Score: ${context.battingTeam} ${context.runs}/${context.wickets} (${context.overs} ov). Target: ${context.target ?? "N/A"}. Balls left: ${context.ballsLeft}. Win Prob: ${context.winProb}%.`,
    context.breakdown?.stakesReason ? `Stakes: ${context.breakdown.stakesReason}.` : "",
    `Recent balls: ${recentSummary}`,
    `Use ONLY these facts. Do not invent names or numbers.`
  ]
    .filter(Boolean)
    .join("\n");

  const result = await runLlmWithFallback({
    systemPrompt: persona.systemPrompt,
    userPrompt,
    fallbackText,
    maxOutputTokens: 90,
    temperature: 0.5
  });

  return NextResponse.json({
    text: result.text.replace(/\n+/g, " ").trim(),
    source: result.source
  });
}

