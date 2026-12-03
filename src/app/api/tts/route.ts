import { NextResponse } from "next/server";
import { PERSONAS } from "@/lib/personas";
import { getServerEnv } from "@/lib/server/env";
import { synthesizeWithElevenLabs } from "@/lib/server/elevenlabs";
import {
  getClientIp,
  overallRateLimiter,
  ttsRateLimiter
} from "@/lib/server/rateLimit";
import { readJsonBodySafe, sanitizePersona } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const parsed = await readJsonBodySafe(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }

  const rawText = parsed.data.text;
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const env = getServerEnv();
  const clippedText = rawText.trim().slice(0, env.maxTtsChars);
  const personaId = sanitizePersona(parsed.data.persona);
  const persona = PERSONAS[personaId];

  const overall = overallRateLimiter.check(ip);
  if (!overall.allowed) {
    return NextResponse.json(
      {
        audioBase64: null,
        contentType: null,
        fallbackText: clippedText,
        source: "fallback",
        rateLimited: true
      },
      { status: 429, headers: { "Retry-After": String(overall.retryAfterSec) } }
    );
  }

  const ttsLimit = ttsRateLimiter.check(ip);
  if (!ttsLimit.allowed) {
    return NextResponse.json(
      {
        audioBase64: null,
        contentType: null,
        fallbackText: clippedText,
        source: "fallback",
        rateLimited: true
      },
      { status: 429, headers: { "Retry-After": String(ttsLimit.retryAfterSec) } }
    );
  }

  const result = await synthesizeWithElevenLabs({
    text: clippedText,
    stability: persona.voiceSettings.elevenLabsStability,
    similarityBoost: persona.voiceSettings.elevenLabsSimilarity
  });

  if (!result) {
    return NextResponse.json({
      audioBase64: null,
      contentType: null,
      fallbackText: clippedText,
      source: "fallback"
    });
  }

  return NextResponse.json({
    audioBase64: result.audioBase64,
    contentType: result.contentType,
    cached: result.cached,
    source: "elevenlabs"
  });
}

