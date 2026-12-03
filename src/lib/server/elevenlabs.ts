import { getServerEnv } from "./env";
import { getCachedTts, setCachedTts } from "./ttsCache";

export async function synthesizeWithElevenLabs(params: {
  text: string;
  stability?: number;
  similarityBoost?: number;
  apiKey?: string;
  voiceId?: string;
  modelId?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ audioBase64: string; contentType: string; cached: boolean } | null> {
  const env = getServerEnv();
  const apiKey = params.apiKey ?? env.elevenLabsApiKey;
  const voiceId = params.voiceId ?? env.elevenLabsVoiceId;
  const modelId = params.modelId ?? env.elevenLabsModel;
  const fetchImpl = params.fetchImpl ?? fetch;

  if (!apiKey) return null;

  const clippedText = params.text.slice(0, env.maxTtsChars).trim();
  if (!clippedText) return null;

  const cached = getCachedTts(voiceId, clippedText);
  if (cached) {
    return {
      audioBase64: cached.audioBase64,
      contentType: cached.contentType,
      cached: true
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
        "xi-api-key": apiKey
      },
      signal: controller.signal,
      body: JSON.stringify({
        text: clippedText,
        model_id: modelId,
        voice_settings: {
          stability: params.stability ?? 0.5,
          similarity_boost: params.similarityBoost ?? 0.75
        }
      })
    });

    if (!res.ok) return null;

    const buffer = await res.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) return null;

    const audioBase64 = Buffer.from(buffer).toString("base64");
    const contentType = res.headers.get("content-type") || "audio/mpeg";
    setCachedTts(voiceId, clippedText, audioBase64, contentType);
    return { audioBase64, contentType, cached: false };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

