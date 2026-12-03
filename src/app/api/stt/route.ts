import { NextResponse } from "next/server";
import { transcribeWithGroq } from "@/lib/server/groq";
import { getClientIp, overallRateLimiter } from "@/lib/server/rateLimit";

export const runtime = "nodejs";

const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_AUDIO_SECONDS = 10;

export async function POST(req: Request) {
  const ip = getClientIp(req);

  const contentLength = req.headers.get("content-length");
  if (contentLength) {
    const len = Number.parseInt(contentLength, 10);
    if (Number.isFinite(len) && len > MAX_AUDIO_BYTES + 64 * 1024) {
      return NextResponse.json(
        { error: "Audio exceeds 4MB limit", text: "", source: "fallback" },
        { status: 413 }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data", text: "", source: "fallback" },
      { status: 400 }
    );
  }

  const audio = formData.get("audio");
  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json(
      { error: "Missing audio blob", text: "", source: "fallback" },
      { status: 400 }
    );
  }

  if (audio.size === 0) {
    return NextResponse.json(
      { error: "Empty audio recording", text: "", source: "fallback" },
      { status: 400 }
    );
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Audio exceeds 4MB limit", text: "", source: "fallback" },
      { status: 413 }
    );
  }

  const durationRaw = formData.get("durationSec");
  if (typeof durationRaw === "string") {
    const durationSec = Number.parseFloat(durationRaw);
    if (Number.isFinite(durationSec) && durationSec > MAX_AUDIO_SECONDS) {
      return NextResponse.json(
        { error: "Audio exceeds 10 second limit", text: "", source: "fallback" },
        { status: 400 }
      );
    }
  }

  const limit = overallRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        text: "",
        source: "fallback",
        notice: "Voice rate limit reached — type your question below."
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const fileName = audio instanceof File && audio.name ? audio.name : "voice.webm";
  const transcript = await transcribeWithGroq({
    audioBlob: audio,
    fileName
  });

  if (!transcript) {
    return NextResponse.json({
      text: "",
      source: "fallback",
      notice: "Cloud STT unavailable — use browser speech or text input."
    });
  }

  return NextResponse.json({
    text: transcript,
    source: "groq"
  });
}

