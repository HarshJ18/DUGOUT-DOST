import { generateWithGemini } from "./gemini";
import { generateWithGroq } from "./groq";

export interface LlmResult {
  text: string;
  source: "gemini" | "groq" | "fallback";
}

/**
 * Runs Gemini (GenLang -> Vertex Express) -> Groq LLM -> deterministic fallback.
 * Never throws and never returns empty text.
 */
export async function runLlmWithFallback(params: {
  systemPrompt: string;
  userPrompt: string;
  fallbackText: string;
  maxOutputTokens?: number;
  temperature?: number;
}): Promise<LlmResult> {
  const { systemPrompt, userPrompt, fallbackText, maxOutputTokens, temperature } = params;

  const geminiResult = await generateWithGemini({
    systemPrompt,
    userPrompt,
    maxOutputTokens,
    temperature
  });
  if (geminiResult) {
    return { text: geminiResult.text, source: "gemini" };
  }

  const groqResult = await generateWithGroq({
    systemPrompt,
    userPrompt,
    maxTokens: maxOutputTokens,
    temperature
  });
  if (groqResult) {
    return { text: groqResult, source: "groq" };
  }

  return { text: fallbackText, source: "fallback" };
}

