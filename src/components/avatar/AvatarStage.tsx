"use client";

import React, { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { EmotionActionHint, EmotionState } from "@/lib/types";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";
import { FallbackAvatar } from "./FallbackAvatar";

const LazyAvatarCanvas = dynamic(() => import("./AvatarCanvas"), {
  ssr: false,
  loading: () => <AvatarSkeleton />
});

function AvatarSkeleton() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl bg-pitch-900/90 animate-pulse">
      <div className="mb-3 h-16 w-16 rounded-full bg-pitch-700/80" />
      <div className="h-24 w-32 rounded-t-3xl bg-pitch-700/60" />
      <span className="mt-3 text-[11px] font-medium text-slate-400">
        Warming up your watch-buddy...
      </span>
    </div>
  );
}

interface AvatarManifest {
  a: boolean;
  emotes: boolean;
}

interface AvatarStageProps {
  personaName: string;
  emotion: EmotionState;
  actionHint: EmotionActionHint;
  caption: string;
  isSpeaking: boolean;
  getAudioAmplitude: () => number;
  audioAmplitude: number;
}

const EMOTION_THEME: Record<
  EmotionState,
  { color: string; bg: string; glow: string; border: string }
> = {
  CHILL: {
    color: "text-slate-300",
    bg: "bg-slate-500/20 border-slate-400/30",
    glow: "rgba(100, 116, 139, 0.22)",
    border: "border-white/15"
  },
  CURIOUS: {
    color: "text-sky-300",
    bg: "bg-sky-500/20 border-sky-400/35",
    glow: "rgba(56, 189, 248, 0.28)",
    border: "border-sky-400/35"
  },
  TENSE: {
    color: "text-amber-300",
    bg: "bg-amber-500/20 border-amber-400/40",
    glow: "rgba(245, 158, 11, 0.30)",
    border: "border-amber-400/45"
  },
  HYPED: {
    color: "text-rose-300",
    bg: "bg-rose-500/25 border-rose-400/50",
    glow: "rgba(255, 42, 85, 0.36)",
    border: "border-rose-500/55"
  },
  SHOCKED: {
    color: "text-lime-electric",
    bg: "bg-lime-electric/20 border-lime-electric/45",
    glow: "rgba(198, 255, 0, 0.30)",
    border: "border-lime-electric/50"
  },
  GUTTED: {
    color: "text-indigo-300",
    bg: "bg-indigo-500/20 border-indigo-400/35",
    glow: "rgba(129, 140, 248, 0.28)",
    border: "border-indigo-400/40"
  }
};

export function AvatarStage({
  personaName,
  emotion,
  actionHint,
  caption,
  isSpeaking,
  getAudioAmplitude,
  audioAmplitude
}: AvatarStageProps) {
  const [afterFirstPaint, setAfterFirstPaint] = useState(false);
  const [manifest, setManifest] = useState<AvatarManifest | null>(null);

  useEffect(() => {
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      if (!cancelled) setAfterFirstPaint(true);
    });

    fetch("/api/avatar-manifest")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AvatarManifest | null) => {
        if (!cancelled && data) setManifest(data);
      })
      .catch(() => {
        if (!cancelled) setManifest({ a: false, emotes: false });
      });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const canRender3D =
    afterFirstPaint && manifest !== null && manifest.emotes && manifest.a;

  const fallbackNode = (
    <FallbackAvatar
      emotion={emotion}
      isSpeaking={isSpeaking}
      audioAmplitude={audioAmplitude}
    />
  );

  const pulseScale = isSpeaking ? 1 + Math.min(0.025, audioAmplitude * 0.035) : 1;
  const emo = EMOTION_THEME[emotion];

  return (
    <div className="flex flex-col gap-3">
      {/* Studio Stage */}
      <div
        className={`relative h-64 sm:h-72 lg:h-[348px] w-full overflow-hidden rounded-3xl border transition-colors duration-500 ${emo.border} bg-gradient-to-b from-[#0d1b36] via-[#091124] to-[#050914] shadow-[0_18px_45px_rgba(0,0,0,0.55)]`}
      >
        {/* Dynamic emotion studio spotlight */}
        <div
          className="pointer-events-none absolute inset-x-8 -top-12 h-40 rounded-full blur-3xl transition-colors duration-500"
          style={{ background: emo.glow }}
        />
        <div className="pointer-events-none absolute inset-x-14 bottom-0 h-16 rounded-full bg-sky-500/10 blur-2xl" />

        {/* Subtle broadcast corner reticles */}
        <div className="pointer-events-none absolute left-3 top-12 h-3 w-3 border-l-2 border-t-2 border-white/15 rounded-tl" />
        <div className="pointer-events-none absolute right-3 top-12 h-3 w-3 border-r-2 border-t-2 border-white/15 rounded-tr" />
        <div className="pointer-events-none absolute left-3 bottom-3 h-3 w-3 border-l-2 border-b-2 border-white/15 rounded-bl" />
        <div className="pointer-events-none absolute right-3 bottom-3 h-3 w-3 border-r-2 border-b-2 border-white/15 rounded-br" />

        {/* Top HUD overlay */}
        <div className="absolute inset-x-3.5 top-3.5 z-20 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-pitch-950/85 px-3 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-md shadow">
            <span className="h-2 w-2 rounded-full bg-lime-electric animate-pulse" />
            <span>{personaName}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400 font-mono text-[10px]">
              {canRender3D ? "3D" : "2D"}
            </span>
          </div>

          <div
            className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest backdrop-blur-md shadow ${emo.bg} ${emo.color}`}
          >
            {emotion}
          </div>
        </div>

        {!afterFirstPaint || manifest === null ? (
          <AvatarSkeleton />
        ) : canRender3D ? (
          <AvatarErrorBoundary resetKey="avatar-a" fallback={fallbackNode}>
            <Suspense fallback={<AvatarSkeleton />}>
              <LazyAvatarCanvas
                emotion={emotion}
                actionHint={actionHint}
                isSpeaking={isSpeaking}
                getAudioAmplitude={getAudioAmplitude}
              />
            </Suspense>
          </AvatarErrorBoundary>
        ) : (
          fallbackNode
        )}
      </div>

      {/* Speech-bubble caption with pointer tail */}
      <div
        style={{ transform: `scale(${pulseScale})` }}
        className={`relative rounded-2xl border px-4 py-3 text-xs sm:text-sm leading-snug transition-all duration-150 ${
          isSpeaking
            ? "border-lime-electric/65 bg-gradient-to-br from-[#162342] to-[#0b1326] text-white shadow-[0_0_26px_rgba(198,255,0,0.18)]"
            : "broadcast-card border-white/10 text-slate-100"
        }`}
        aria-live="polite"
      >
        <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-2 font-bold text-lime-electric">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSpeaking ? "bg-lime-electric animate-ping" : "bg-slate-500"
              }`}
            />
            {isSpeaking ? "Speaking Live" : "Watch-Buddy Commentary"}
          </span>

          {isSpeaking && (
            <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
              {[0.55, 1.0, 0.7, 0.95, 0.6].map((mult, idx) => (
                <span
                  key={idx}
                  className="w-0.5 rounded-full bg-lime-electric transition-all duration-75"
                  style={{
                    height: `${Math.max(25, Math.min(100, audioAmplitude * 115 * mult))}%`
                  }}
                />
              ))}
            </span>
          )}
        </div>
        <p className="font-medium text-slate-100">{caption}</p>
      </div>
    </div>
  );
}
