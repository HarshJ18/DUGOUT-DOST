export function getServerEnv() {
  const maxTtsRaw = Number.parseInt(process.env.MAX_TTS_CHARS ?? "300", 10);
  const maxTtsChars = Number.isFinite(maxTtsRaw) && maxTtsRaw > 0 ? Math.min(maxTtsRaw, 1000) : 300;

  return {
    geminiApiKey: (process.env.GEMINI_API_KEY ?? "").trim(),
    geminiModel: (process.env.GEMINI_MODEL ?? "gemini-2.5-flash").trim() || "gemini-2.5-flash",
    groqApiKey: (process.env.GROQ_API_KEY ?? "").trim(),
    groqSttModel:
      (process.env.GROQ_STT_MODEL ?? "whisper-large-v3-turbo").trim() || "whisper-large-v3-turbo",
    groqLlmModel:
      (process.env.GROQ_LLM_MODEL ?? "llama-3.3-70b-versatile").trim() || "llama-3.3-70b-versatile",
    elevenLabsApiKey: (process.env.ELEVENLABS_API_KEY ?? "").trim(),
    elevenLabsVoiceId:
      (process.env.ELEVENLABS_VOICE_ID ?? "21m00Tcm4TlvDq8ikWAM").trim() || "21m00Tcm4TlvDq8ikWAM",
    elevenLabsModel:
      (process.env.ELEVENLABS_MODEL ?? "eleven_flash_v2_5").trim() || "eleven_flash_v2_5",
    maxTtsChars
  };
}

