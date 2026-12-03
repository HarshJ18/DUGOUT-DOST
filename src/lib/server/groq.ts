import { getServerEnv } from "./env";

export interface GroqLlmOptions {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

export async function generateWithGroq(
  options: GroqLlmOptions
): Promise<string | null> {
  const env = getServerEnv();
  const apiKey = options.apiKey ?? env.groqApiKey;
  const model = options.model ?? env.groqLlmModel;
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt }
        ],
        max_tokens: options.maxTokens ?? 180,
        temperature: options.temperature ?? 0.4
      })
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json?.choices?.[0]?.message?.content?.trim();
    return content && content.length > 0 ? content : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeWithGroq(params: {
  audioBlob: Blob;
  fileName: string;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}): Promise<string | null> {
  const env = getServerEnv();
  const apiKey = params.apiKey ?? env.groqApiKey;
  const model = params.model ?? env.groqSttModel;
  const fetchImpl = params.fetchImpl ?? fetch;

  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const form = new FormData();
    form.append("file", params.audioBlob, params.fileName);
    form.append("model", model);
    form.append("response_format", "json");

    const res = await fetchImpl("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`
      },
      signal: controller.signal,
      body: form
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { text?: unknown };
    return typeof json?.text === "string" && json.text.trim().length > 0
      ? json.text.trim()
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

