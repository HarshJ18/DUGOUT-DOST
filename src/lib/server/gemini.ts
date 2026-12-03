import { getServerEnv } from "./env";

export type GeminiEndpointKind = "genlang" | "vertex";

let preferredEndpoint: GeminiEndpointKind | null = null;

export function resetGeminiEndpointCache(): void {
  preferredEndpoint = null;
}

export function getPreferredGeminiEndpoint(): GeminiEndpointKind | null {
  return preferredEndpoint;
}

export interface GeminiCallOptions {
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens?: number;
  temperature?: number;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

function extractGeminiText(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const candidates = (data as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as {
    content?: { parts?: Array<{ text?: unknown }> };
  };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const joined = parts
    .map((p) => (typeof p?.text === "string" ? p.text : ""))
    .join("")
    .trim();
  return joined.length > 0 ? joined : null;
}

async function callSingleGeminiEndpoint(params: {
  kind: GeminiEndpointKind;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens: number;
  temperature: number;
  fetchImpl: typeof fetch;
}): Promise<{ ok: true; text: string } | { ok: false; status: number }> {
  const {
    kind,
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    maxOutputTokens,
    temperature,
    fetchImpl
  } = params;

  const encodedModel = encodeURIComponent(model);
  const url =
    kind === "genlang"
      ? `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`
      : `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  if (kind === "genlang") {
    headers["x-goog-api-key"] = apiKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }]
          }
        ],
        generationConfig: {
          temperature,
          maxOutputTokens
        }
      })
    });

    if (!res.ok) {
      return { ok: false, status: res.status };
    }

    const json = await res.json();
    const text = extractGeminiText(json);
    if (!text) {
      return { ok: false, status: 502 };
    }
    return { ok: true, text };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls Gemini trying Generative Language API first (x-goog-api-key header).
 * On 401/403/404, tries Vertex AI Express endpoint (?key= query param).
 * Remembers the working endpoint in module memory.
 */
export async function generateWithGemini(
  options: GeminiCallOptions
): Promise<{ text: string; endpoint: GeminiEndpointKind } | null> {
  const env = getServerEnv();
  const apiKey = options.apiKey ?? env.geminiApiKey;
  const model = options.model ?? env.geminiModel;
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!apiKey) return null;

  const order: GeminiEndpointKind[] =
    preferredEndpoint === "vertex" ? ["vertex", "genlang"] : ["genlang", "vertex"];

  for (let i = 0; i < order.length; i++) {
    const kind = order[i];
    const result = await callSingleGeminiEndpoint({
      kind,
      apiKey,
      model,
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      maxOutputTokens: options.maxOutputTokens ?? 180,
      temperature: options.temperature ?? 0.4,
      fetchImpl
    });

    if (result.ok) {
      preferredEndpoint = kind;
      return { text: result.text, endpoint: kind };
    }

    // Only retry the alternate endpoint on 401/403/404
    const retryable = result.status === 401 || result.status === 403 || result.status === 404;
    if (!retryable) {
      return null;
    }
  }

  return null;
}

