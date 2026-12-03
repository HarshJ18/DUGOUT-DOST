import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  generateWithGemini,
  getPreferredGeminiEndpoint,
  resetGeminiEndpointCache
} from "@/lib/server/gemini";
import { runLlmWithFallback } from "@/lib/server/llmOrchestrator";

describe("Gemini adapter fallback order", () => {
  beforeEach(() => {
    resetGeminiEndpointCache();
  });

  it("tries Generative Language API first and falls back to Vertex Express on 401/403/404, remembering the working endpoint", async () => {
    const calls: string[] = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);

      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response(JSON.stringify({ error: "API key invalid for genlang" }), {
          status: 403
        });
      }

      if (url.includes("aiplatform.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Vertex worked!" }] } }]
          }),
          { status: 200 }
        );
      }

      return new Response("Not found", { status: 404 });
    });

    const first = await generateWithGemini({
      systemPrompt: "sys",
      userPrompt: "hi",
      apiKey: "AQ.test-vertex-key",
      model: "gemini-2.5-flash",
      fetchImpl: mockFetch as unknown as typeof fetch
    });

    expect(first).toEqual({ text: "Vertex worked!", endpoint: "vertex" });
    expect(calls[0]).toContain("generativelanguage.googleapis.com");
    expect(calls[1]).toContain("aiplatform.googleapis.com");
    expect(calls[1]).toContain("key=AQ.test-vertex-key");
    expect(getPreferredGeminiEndpoint()).toBe("vertex");

    // Second call should go straight to Vertex without hitting genlang again
    calls.length = 0;
    const second = await generateWithGemini({
      systemPrompt: "sys",
      userPrompt: "hi again",
      apiKey: "AQ.test-vertex-key",
      model: "gemini-2.5-flash",
      fetchImpl: mockFetch as unknown as typeof fetch
    });

    expect(second).toEqual({ text: "Vertex worked!", endpoint: "vertex" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("aiplatform.googleapis.com");
  });

  it("falls back to deterministic template when no keys are configured", async () => {
    const res = await runLlmWithFallback({
      systemPrompt: "sys",
      userPrompt: "user",
      fallbackText: "Deterministic template line"
    });
    expect(res).toEqual({
      text: "Deterministic template line",
      source: "fallback"
    });
  });
});

