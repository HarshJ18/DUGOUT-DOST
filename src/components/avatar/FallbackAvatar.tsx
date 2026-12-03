"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { EmotionState } from "@/lib/types";

interface FallbackAvatarProps {
  emotion: EmotionState;
  isSpeaking: boolean;
  audioAmplitude: number;
}

const EMOTION_CONFIG: Record<
  EmotionState,
  {
    accent: string;
    bgGlow: string;
    label: string;
    badge: string;
  }
> = {
  CHILL: {
    accent: "#64748B",
    bgGlow: "rgba(100, 116, 139, 0.22)",
    label: "CHILL",
    badge: "Cruising"
  },
  CURIOUS: {
    accent: "#38BDF8",
    bgGlow: "rgba(56, 189, 248, 0.25)",
    label: "CURIOUS",
    badge: "Peeking"
  },
  TENSE: {
    accent: "#F59E0B",
    bgGlow: "rgba(245, 158, 11, 0.28)",
    label: "TENSE",
    badge: "On Edge"
  },
  HYPED: {
    accent: "#FF2A55",
    bgGlow: "rgba(255, 42, 85, 0.34)",
    label: "HYPED",
    badge: "Going Wild"
  },
  SHOCKED: {
    accent: "#C6FF00",
    bgGlow: "rgba(198, 255, 0, 0.28)",
    label: "SHOCKED",
    badge: "Stunned!"
  },
  GUTTED: {
    accent: "#818CF8",
    bgGlow: "rgba(129, 140, 248, 0.25)",
    label: "GUTTED",
    badge: "Heartbreak"
  }
};

export function FallbackAvatar({
  emotion,
  isSpeaking,
  audioAmplitude
}: FallbackAvatarProps) {
  const reducedMotion = useReducedMotion();
  const cfg = EMOTION_CONFIG[emotion];

  const skinTone = "#D99B72";
  const hairColor = "#161B2E";
  const jerseyColor = "#0EA5E9";
  const jerseyTrim = "#C6FF00";

  const bodyAnim = reducedMotion
    ? {}
    : emotion === "HYPED"
    ? { y: [0, -7, 0], rotate: [0, -1.5, 1.5, 0] }
    : emotion === "TENSE"
    ? { y: [0, -2, 0], scale: [1, 1.02, 1] }
    : emotion === "SHOCKED"
    ? { scale: [1, 1.05, 1], y: [0, -4, 0] }
    : emotion === "GUTTED"
    ? { y: [0, 4, 3] }
    : { y: [0, -2.5, 0] };

  const headTilt =
    emotion === "CURIOUS"
      ? 6
      : emotion === "GUTTED"
      ? 10
      : emotion === "TENSE"
      ? -4
      : 0;

  const speakScale = isSpeaking ? 1 + Math.min(0.45, audioAmplitude * 0.5) : 1;

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${cfg.bgGlow}, rgba(10, 16, 32, 0.95) 72%)`
      }}
      data-testid="fallback-avatar"
      data-emotion={emotion}
    >
      <div
        className="pointer-events-none absolute inset-x-8 top-4 h-24 rounded-full blur-2xl opacity-50"
        style={{ background: cfg.accent }}
      />

      <motion.div
        animate={bodyAnim}
        transition={{
          duration: emotion === "HYPED" ? 0.55 : emotion === "TENSE" ? 0.9 : 2.4,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="relative flex items-center justify-center"
      >
        <svg
          viewBox="0 0 220 230"
          className="h-52 w-52 sm:h-60 sm:w-60 drop-shadow-[0_14px_26px_rgba(0,0,0,0.55)]"
          role="img"
          aria-label={`Dugout Dost Avatar looking ${emotion.toLowerCase()}`}
        >
          <path
            d="M 42 225 C 45 170, 72 154, 110 154 C 148 154, 175 170, 178 225 Z"
            fill={jerseyColor}
          />
          <path
            d="M 88 155 L 110 178 L 132 155"
            fill="none"
            stroke={jerseyTrim}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="74" y="188" width="72" height="6" rx="3" fill={jerseyTrim} opacity="0.85" />
          <rect x="97" y="132" width="26" height="28" rx="10" fill={skinTone} />

          <g transform={`rotate(${headTilt} 110 102)`}>
            <circle cx="67" cy="100" r="9" fill={skinTone} />
            <circle cx="153" cy="100" r="9" fill={skinTone} />
            <rect x="69" y="54" width="82" height="90" rx="40" fill={skinTone} />

            <path
              d="M 67 86 C 68 48, 152 48, 153 86 C 145 70, 75 70, 67 86 Z"
              fill={hairColor}
            />
            <path d="M 73 66 C 85 45, 135 45, 147 66 Z" fill="#0284C7" />
            <rect x="92" y="52" width="36" height="6" rx="3" fill="#C6FF00" />

            {emotion === "TENSE" || emotion === "HYPED" ? (
              <>
                <path d="M 81 84 L 97 88" stroke="#1E1B18" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 139 84 L 123 88" stroke="#1E1B18" strokeWidth="3.5" strokeLinecap="round" />
              </>
            ) : emotion === "GUTTED" ? (
              <>
                <path d="M 81 88 L 97 83" stroke="#1E1B18" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M 139 88 L 123 83" stroke="#1E1B18" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : emotion === "SHOCKED" || emotion === "CURIOUS" ? (
              <>
                <path d="M 81 80 Q 89 75 97 80" fill="none" stroke="#1E1B18" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M 123 80 Q 131 75 139 80" fill="none" stroke="#1E1B18" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M 81 84 Q 89 82 97 84" fill="none" stroke="#1E1B18" strokeWidth="3" strokeLinecap="round" />
                <path d="M 123 84 Q 131 82 139 84" fill="none" stroke="#1E1B18" strokeWidth="3" strokeLinecap="round" />
              </>
            )}

            {emotion === "SHOCKED" ? (
              <>
                <circle cx="89" cy="96" r="7" fill="#FFFFFF" />
                <circle cx="131" cy="96" r="7" fill="#FFFFFF" />
                <circle cx="89" cy="96" r="3" fill="#0F172A" />
                <circle cx="131" cy="96" r="3" fill="#0F172A" />
              </>
            ) : emotion === "GUTTED" ? (
              <>
                <path d="M 83 96 Q 89 100 95 96" fill="none" stroke="#1E1B18" strokeWidth="3" strokeLinecap="round" />
                <path d="M 125 96 Q 131 100 137 96" fill="none" stroke="#1E1B18" strokeWidth="3" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="89" cy="96" rx="4.5" ry="5" fill="#1E1B18" />
                <ellipse cx="131" cy="96" rx="4.5" ry="5" fill="#1E1B18" />
                <circle cx="90.5" cy="94" r="1.5" fill="#FFFFFF" />
                <circle cx="132.5" cy="94" r="1.5" fill="#FFFFFF" />
              </>
            )}

            <g transform={`translate(110 121) scale(1 ${speakScale}) translate(-110 -121)`}>
              {emotion === "HYPED" ? (
                <path
                  d="M 94 116 Q 110 134 126 116 Z"
                  fill="#7F1D1D"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              ) : emotion === "SHOCKED" ? (
                <ellipse cx="110" cy="121" rx="7.5" ry="9" fill="#7F1D1D" stroke="#1E1B18" strokeWidth="2.5" />
              ) : emotion === "GUTTED" ? (
                <path
                  d="M 97 125 Q 110 114 123 125"
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              ) : emotion === "TENSE" ? (
                <path
                  d="M 97 121 L 104 119 L 110 122 L 116 119 L 123 121"
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M 97 118 Q 110 127 123 118"
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
            </g>

            {emotion === "TENSE" && (
              <path
                d="M 145 78 C 149 85, 149 91, 145 91 C 141 91, 141 85, 145 78 Z"
                fill="#38BDF8"
              />
            )}
          </g>
        </svg>
      </motion.div>

      <div
        className="absolute bottom-2.5 left-3 flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase backdrop-blur-md"
        style={{
          borderColor: `${cfg.accent}66`,
          backgroundColor: "rgba(5, 9, 20, 0.72)",
          color: cfg.accent
        }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: cfg.accent }}
        />
        {cfg.label} · {cfg.badge}
      </div>
    </div>
  );
}
