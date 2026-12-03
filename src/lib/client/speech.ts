"use client";

import { PERSONAS } from "@/lib/personas";
import type { PersonaId } from "@/lib/types";
import { createAudioElementMeter, type AudioMeter } from "@/lib/avatar/audioAnalyser";

export interface SpeechController {
  speak: (text: string, personaId: PersonaId) => Promise<void>;
  stop: () => void;
  getAmplitude: () => number;
}

export function createSpeechController(callbacks: {
  onStart: () => void;
  onEnd: () => void;
  onAmplitude?: (amp: number) => void;
}): SpeechController {
  let currentAudio: HTMLAudioElement | null = null;
  let currentMeter: AudioMeter | null = null;
  let rafId: number | null = null;
  let synthTimer: number | null = null;
  let active = false;

  const stop = () => {
    active = false;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (synthTimer !== null) {
      window.clearInterval(synthTimer);
      synthTimer = null;
    }
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.src = "";
      } catch {
        // ignore
      }
      currentAudio = null;
    }
    if (currentMeter) {
      currentMeter.cleanup();
      currentMeter = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    callbacks.onAmplitude?.(0);
    callbacks.onEnd();
  };

  const getAmplitude = () => {
    if (!active) return 0;
    if (currentMeter) return currentMeter.getAmplitude();
    // Smooth deterministic oscillation fallback during browser speechSynthesis
    return 0.35 + 0.25 * Math.sin(performance.now() * 0.015);
  };

  const speakWithBrowserSynth = (text: string, personaId: PersonaId) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      callbacks.onEnd();
      return;
    }

    try {
      const persona = PERSONAS[personaId];
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = persona.voiceSettings.rate;
      utter.pitch = persona.voiceSettings.pitch;

      const voices = window.speechSynthesis.getVoices();
      for (const lang of persona.voiceSettings.preferredLangs) {
        const match = voices.find((v) =>
          v.lang.toLowerCase().startsWith(lang.toLowerCase())
        );
        if (match) {
          utter.voice = match;
          utter.lang = match.lang;
          break;
        }
      }

      active = true;
      callbacks.onStart();

      synthTimer = window.setInterval(() => {
        if (!active) return;
        callbacks.onAmplitude?.(getAmplitude());
      }, 90);

      utter.onend = () => stop();
      utter.onerror = () => stop();

      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      stop();
    }
  };

  const speak = async (text: string, personaId: PersonaId) => {
    stop();
    const trimmed = text.trim();
    if (!trimmed) return;

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, persona: personaId })
      });

      const data = (await res.json()) as {
        audioBase64?: string | null;
        contentType?: string | null;
        source?: string;
      };

      if (data?.audioBase64) {
        const mime = data.contentType || "audio/mpeg";
        const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
        audio.crossOrigin = "anonymous";
        currentAudio = audio;
        currentMeter = createAudioElementMeter(audio);
        active = true;
        callbacks.onStart();

        const tick = () => {
          if (!active) return;
          callbacks.onAmplitude?.(getAmplitude());
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);

        audio.onended = () => stop();
        audio.onerror = () => {
          stop();
          speakWithBrowserSynth(trimmed, personaId);
        };

        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speechSynthesis
    }

    speakWithBrowserSynth(trimmed, personaId);
  };

  return { speak, stop, getAmplitude };
}

