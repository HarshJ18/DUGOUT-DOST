import { NextResponse } from "next/server";
import { PERSONAS } from "@/lib/personas";
import { generateFallbackAsk } from "@/lib/fallbacks";
import { searchGlossary } from "@/lib/glossary";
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
  const parsed = await readJsonBodySafe(req, 64 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }

  const rawQuestion = parsed.data.question;
  if (typeof rawQuestion !== "string" || rawQuestion.trim().length === 0) {
    return NextResponse.json({ error: "Question is required" }, { status: 400 });
  }
  const question = rawQuestion.trim().slice(0, 300);
  const personaId = sanitizePersona(parsed.data.persona);
  const context = sanitizeMatchContext(parsed.data.matchContext);
  if (!context) {
    return NextResponse.json({ error: "Invalid matchContext" }, { status: 400 });
  }

  const glossaryMatches = searchGlossary(question, 3);
  const fallback = generateFallbackAsk({
    question,
    personaId,
    context
  });

  const limit = overallRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        text: fallback.answer,
        source: "fallback",
        glossaryTerms: glossaryMatches.map((g) => g.term),
        rateLimited: true
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const persona = PERSONAS[personaId];
  const eventsText = context.recentEvents
    .slice(-30)
    .map((e) => `${e.overLabel} (${e.batter} vs ${e.bowler}, ${e.runs}r${e.wicket ? ", WICKET" : ""}): ${e.commentary}`)
    .join("\n");

  const glossaryText =
    glossaryMatches.length > 0
      ? glossaryMatches
          .map((g) => `- ${g.term}: ${g.simpleDefinition} (Analogy: ${g.analogy})`)
          .join("\n")
      : "No direct glossary matches.";

  const userPrompt = [
    `User question: "${question}"`,
    `Answer in 1-3 short sentences in character. Ground your answer ONLY in the match context and glossary below.`,
    `If the question asks for facts not present in the match context or glossary (like off-field news, weather, or other matches), clearly say you don't know from the live match feed instead of inventing anything.`,
    `LIVE MATCH STATE:`,
    `${context.battingTeam} ${context.runs}/${context.wickets} in ${context.overs} overs (Target: ${context.target ?? "N/A"}, Balls left: ${context.ballsLeft}, Win Prob: ${context.winProb}%, Drama Score: ${context.dramaScore}/100, Verdict: ${context.verdict}).`,
    `On strike: ${context.strikerName} (${context.strikerRuns}* off ${context.strikerBalls}) facing ${context.bowlerName}.`,
    `LAST 30 EVENTS:`,
    eventsText || "No balls bowled yet.",
    `RELEVANT CRICKET GLOSSARY:`,
    glossaryText
  ].join("\n");

  const result = await runLlmWithFallback({
    systemPrompt: persona.systemPrompt,
    userPrompt,
    fallbackText: fallback.answer,
    maxOutputTokens: 180,
    temperature: 0.35
  });

  return NextResponse.json({
    text: result.text.replace(/\n+/g, " ").trim(),
    source: result.source,
    glossaryTerms: glossaryMatches.map((g) => g.term)
  });
}

