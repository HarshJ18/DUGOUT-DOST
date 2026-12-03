import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getServerEnv } from "@/lib/server/env";
import type { ServiceHealth } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const env = getServerEnv();

  const publicDir = path.join(process.cwd(), "public");
  const hasAvatarA = fs.existsSync(path.join(publicDir, "avatars", "avatar-a.glb"));
  const hasAvatarB = fs.existsSync(path.join(publicDir, "avatars", "avatar-b.glb"));
  const hasEmotes = fs.existsSync(path.join(publicDir, "animations", "emotes.glb"));

  const health: ServiceHealth = {
    gemini: env.geminiApiKey.length > 0 ? "live" : "fallback",
    groq_stt: env.groqApiKey.length > 0 ? "live" : "fallback",
    groq_llm: env.groqApiKey.length > 0 ? "live" : "fallback",
    tts: env.elevenLabsApiKey.length > 0 ? "live" : "fallback",
    avatar: (hasAvatarA || hasAvatarB) && hasEmotes ? "live" : "fallback"
  };

  return NextResponse.json(health, {
    headers: { "Cache-Control": "no-store" }
  });
}

