"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ShieldAlert, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import {
  computeFantasyPoints,
  detectMoments,
  dramaScore,
  mapEmotion,
  verdictRank,
  verdictWithHysteresis,
  winProbability
} from "@/lib/engine";
import {
  generateFallbackAsk,
  generateFallbackCatchup,
  generateFallbackWhy,
  pickPersonaFallbackLine,
  type MatchContextPayload
} from "@/lib/fallbacks";
import { PERSONAS, PERSONA_LIST } from "@/lib/personas";
import { SimulatedMatchFeed } from "@/lib/sim";
import { getPlayerById, getTeamById } from "@/lib/sim/teams";
import {
  playAlertBeep,
  playReactionSound,
  type ReactionType
} from "@/lib/avatar/audioAnalyser";
import { createSpeechController, type SpeechController } from "@/lib/client/speech";
import type {
  EmotionState,
  PersonaId,
  ScenarioId,
  ServiceHealth,
  UserStakes,
  Verdict
} from "@/lib/types";
import { AvatarStage } from "./avatar/AvatarStage";
import { AiStatusBadge } from "./AiStatusBadge";
import { AskPanel } from "./AskPanel";
import { BossSafeView } from "./BossSafeView";
import { CatchMeUp } from "./CatchMeUp";
import { DramaMeter } from "./DramaMeter";
import { DramaTimeline } from "./DramaTimeline";
import { EscalationToast } from "./EscalationToast";
import { GlossaryDrawer } from "./GlossaryDrawer";
import { MatchControls } from "./MatchControls";
import { ReactionBar } from "./ReactionBar";
import { ScorecardDrawer } from "./ScorecardDrawer";
import { StakesSheet } from "./StakesSheet";

const DEFAULT_STAKES: UserStakes = {
  favoriteTeamId: "mm",
  captainId: "mm-3", // Aarav Deshmukh
  viceCaptainId: "mm-4" // Kabir Nair
};

const STORAGE_KEYS = {
  stakes: "dugout_dost_stakes_v1",
  persona: "dugout_dost_persona_v1",
  muted: "dugout_dost_muted_v1",
  soundUnlocked: "dugout_dost_sound_unlocked_v1"
} as const;

const EXCEL_FAVICON_DATA =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23217346'/%3E%3Ctext x='16' y='22' font-family='Arial' font-size='18' font-weight='bold' fill='white' text-anchor='middle'%3EX%3C/text%3E%3C/svg%3E";

export function DugoutDostApp() {
  const scenarios = useMemo(() => SimulatedMatchFeed.getScenarios(), []);

  const [scenarioId, setScenarioId] = useState<ScenarioId>("last-over-thriller");
  const scenario = useMemo(
    () => SimulatedMatchFeed.getScenario(scenarioId),
    [scenarioId]
  );

  const [currentIndex, setCurrentIndex] = useState<number>(scenario.initialLiveIndex);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 4 | 10>(4);

  const [stakes, setStakes] = useState<UserStakes>(DEFAULT_STAKES);
  const [personaId, setPersonaId] = useState<PersonaId>("gully-uncle");

  const [soundUnlocked, setSoundUnlocked] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [beepEnabled, setBeepEnabled] = useState<boolean>(false);
  const [bossSafe, setBossSafe] = useState<boolean>(false);
  const [stakesOpen, setStakesOpen] = useState<boolean>(false);
  const [glossaryOpen, setGlossaryOpen] = useState<boolean>(false);
  const [scorecardOpen, setScorecardOpen] = useState<boolean>(false);
  const [reactionEmotion, setReactionEmotion] = useState<EmotionState | null>(null);

  const [health, setHealth] = useState<ServiceHealth | null>(null);

  // Avatar speaking state
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [audioAmplitude, setAudioAmplitude] = useState<number>(0);
  const [caption, setCaption] = useState<string>(
    "Scene set hai boss! Last-over thriller live — let's see if you need to drop work."
  );

  // AI panels state
  const [whyLine, setWhyLine] = useState<string>(
    "Tight chase heating up — watch how the win probability swings!"
  );
  const [whySource, setWhySource] = useState<string>("fallback");

  const [catchupLoading, setCatchupLoading] = useState<boolean>(false);
  const [catchupSummary, setCatchupSummary] = useState<string | null>(null);
  const [catchupSource, setCatchupSource] = useState<string | null>(null);

  const [askLoading, setAskLoading] = useState<boolean>(false);
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askSource, setAskSource] = useState<string | null>(null);
  const [askGlossary, setAskGlossary] = useState<string[]>([]);

  // Mobile swipe/tab active section
  const [mobileTab, setMobileTab] = useState<"timeline" | "catchup" | "ask">(
    "timeline"
  );

  // Escalation toast & DND
  const [toastState, setToastState] = useState<{
    visible: boolean;
    from: Verdict;
    to: Verdict;
  }>({ visible: false, from: "IGNORE", to: "GLANCE" });
  const dndUntilRef = useRef<number>(0);
  const lastProactiveBallRef = useRef<number>(-99);
  const lastProactiveTimeRef = useRef<number>(0);
  const prevVerdictRef = useRef<Verdict | null>(null);
  const originalTitleRef = useRef<string>("DUGOUT DOST — Live Match Watch-Buddy");
  const originalFaviconRef = useRef<string>("");
  const speechCtrlRef = useRef<SpeechController | null>(null);

  // Initialize localStorage state safely after mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    originalTitleRef.current = document.title;
    const existingIcon = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (existingIcon?.href) {
      originalFaviconRef.current = existingIcon.href;
    }

    try {
      const savedStakes = window.localStorage.getItem(STORAGE_KEYS.stakes);
      if (savedStakes) {
        const parsed = JSON.parse(savedStakes) as UserStakes;
        if (parsed.favoriteTeamId && parsed.captainId && parsed.viceCaptainId) {
          setStakes(parsed);
        }
      }
      const savedPersona = window.localStorage.getItem(STORAGE_KEYS.persona);
      if (
        savedPersona === "gully-uncle" ||
        savedPersona === "calm-analyst" ||
        savedPersona === "nervous-mom" ||
        savedPersona === "newbie-guide"
      ) {
        setPersonaId(savedPersona);
      }

      const savedUnlocked = window.localStorage.getItem(STORAGE_KEYS.soundUnlocked);
      const savedMuted = window.localStorage.getItem(STORAGE_KEYS.muted);
      if (savedUnlocked === "true") {
        setSoundUnlocked(true);
        setMuted(savedMuted === "true");
      }
    } catch {
      // ignore storage errors
    }

    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ServiceHealth | null) => {
        if (data) setHealth(data);
      })
      .catch(() => {});
  }, []);

  // Speech controller lifecycle
  useEffect(() => {
    const ctrl = createSpeechController({
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        setAudioAmplitude(0);
      },
      onAmplitude: (amp) => setAudioAmplitude(amp)
    });
    speechCtrlRef.current = ctrl;
    return () => ctrl.stop();
  }, []);

  // Persist user preferences
  const handleUpdateStakes = useCallback((next: UserStakes) => {
    setStakes(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEYS.stakes, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  }, []);

  const handleChangePersona = useCallback((id: PersonaId) => {
    setPersonaId(id);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEYS.persona, id);
      } catch {
        // ignore
      }
    }
  }, []);

  const handleEnableOrToggleSound = useCallback(() => {
    if (!soundUnlocked) {
      setSoundUnlocked(true);
      setMuted(false);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(STORAGE_KEYS.soundUnlocked, "true");
          window.localStorage.setItem(STORAGE_KEYS.muted, "false");
        } catch {
          // ignore
        }
      }
      return;
    }

    const nextMuted = !muted;
    setMuted(nextMuted);
    if (nextMuted) {
      speechCtrlRef.current?.stop();
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEYS.muted, String(nextMuted));
      } catch {
        // ignore
      }
    }
  }, [soundUnlocked, muted]);

  const speakIfAllowed = useCallback(
    (text: string, pId: PersonaId) => {
      setCaption(text);
      if (!bossSafe && soundUnlocked && !muted) {
        speechCtrlRef.current?.speak(text, pId);
      }
    },
    [bossSafe, soundUnlocked, muted]
  );

  // Boss-Safe Mode keyboard shortcut `B` + title/favicon + auto-mute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        setBossSafe((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (bossSafe) {
      speechCtrlRef.current?.stop();
      setMuted(true);
      document.title = "Q3_Budget_Review.xlsx - Excel";
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = EXCEL_FAVICON_DATA;
    } else {
      document.title = originalTitleRef.current;
      if (link && originalFaviconRef.current) {
        link.href = originalFaviconRef.current;
      } else if (link) {
        link.removeAttribute("href");
      }
    }
  }, [bossSafe]);

  // Precompute win probabilities & moments for the active scenario
  const winProbs = useMemo(
    () => scenario.events.map((ev) => winProbability(ev.stateAfter)),
    [scenario]
  );

  const moments = useMemo(
    () => detectMoments(scenario.events, winProbs, stakes),
    [scenario.events, winProbs, stakes]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentIndex >= scenario.events.length - 1) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = speed === 1 ? 2000 : speed === 4 ? 500 : 200;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= scenario.events.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, currentIndex, scenario.events.length]);

  const safeIndex = Math.max(0, Math.min(currentIndex, scenario.events.length - 1));
  const currentEvent = scenario.events[safeIndex];
  const prevEvent = safeIndex > 0 ? scenario.events[safeIndex - 1] : null;
  const recentEvents = useMemo(
    () => scenario.events.slice(Math.max(0, safeIndex - 15), safeIndex + 1),
    [scenario.events, safeIndex]
  );

  const currentWinProb = winProbs[safeIndex] ?? 50;
  const lookback6Idx = Math.max(0, safeIndex - 6);
  const winProbDelta6 = currentWinProb - (winProbs[lookback6Idx] ?? currentWinProb);

  const dramaResult = useMemo(
    () =>
      dramaScore(
        prevEvent?.stateAfter ?? null,
        currentEvent.stateAfter,
        recentEvents,
        stakes
      ),
    [prevEvent, currentEvent.stateAfter, recentEvents, stakes]
  );

  const verdict = useMemo(
    () => verdictWithHysteresis(dramaResult.score, prevVerdictRef.current),
    [dramaResult.score]
  );

  const emotionResult = useMemo(
    () =>
      mapEmotion({
        verdict,
        prevVerdict: prevVerdictRef.current,
        recentEvents,
        winProbDelta6,
        userStakes: stakes
      }),
    [verdict, recentEvents, winProbDelta6, stakes]
  );

  const fantasyScore = useMemo(
    () => computeFantasyPoints(currentEvent.stateAfter, stakes),
    [currentEvent.stateAfter, stakes]
  );

  const displayedEmotion = reactionEmotion ?? emotionResult.emotion;

  // Background tab-title flash alert when user is away on another tab during high drama
  useEffect(() => {
    if (typeof document === "undefined" || bossSafe) return;
    if (verdict !== "DROP EVERYTHING" && verdict !== "WATCH NOW") {
      if (!document.hidden) document.title = originalTitleRef.current;
      return;
    }

    let toggle = false;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        document.title = originalTitleRef.current;
        return;
      }
      toggle = !toggle;
      const st = currentEvent.stateAfter;
      const teamShort = getTeamById(st.battingTeamId).shortName;
      document.title = toggle
        ? `🔴 ${verdict} — ${teamShort} ${st.runs}/${st.wickets}`
        : originalTitleRef.current;
    }, 1100);

    const onVis = () => {
      if (!document.hidden && !bossSafe) {
        document.title = originalTitleRef.current;
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      if (!bossSafe) document.title = originalTitleRef.current;
    };
  }, [verdict, bossSafe, currentEvent.stateAfter]);

  const buildMatchContext = useCallback((): MatchContextPayload => {
    const st = currentEvent.stateAfter;
    const batTeam = getTeamById(st.battingTeamId);
    const bowlTeam = getTeamById(st.bowlingTeamId);
    const striker = batTeam.players.find((p) => p.id === st.strikerId);
    const bowler = bowlTeam.players.find((p) => p.id === st.bowlerId);
    const strikerStat = st.batterStats[st.strikerId];

    return {
      scenarioTitle: scenario.title,
      battingTeam: batTeam.name,
      bowlingTeam: bowlTeam.name,
      runs: st.runs,
      wickets: st.wickets,
      overs: currentEvent.overLabel,
      target: st.target,
      ballsLeft: Math.max(0, 120 - st.legalBalls),
      winProb: currentWinProb,
      dramaScore: dramaResult.score,
      verdict,
      strikerName: striker?.name ?? currentEvent.batter,
      strikerRuns: strikerStat?.runs ?? 0,
      strikerBalls: strikerStat?.balls ?? 0,
      bowlerName: bowler?.name ?? currentEvent.bowler,
      breakdown: dramaResult.breakdown,
      recentEvents: scenario.events
        .slice(Math.max(0, safeIndex - 29), safeIndex + 1)
        .map((e) => ({
          overLabel: e.overLabel,
          batter: e.batter,
          bowler: e.bowler,
          runs: e.runs,
          wicket: e.wicket,
          tag: e.tag,
          commentary: e.commentary
        }))
    };
  }, [currentEvent, scenario, safeIndex, currentWinProb, dramaResult, verdict]);

  // Keep fallback why-line synced with live score/stakes on each delivery
  useEffect(() => {
    if (whySource === "fallback") {
      const ctx = buildMatchContext();
      setWhyLine(generateFallbackWhy(ctx, personaId));
    }
  }, [safeIndex, dramaResult.score, stakes, personaId, whySource, buildMatchContext]);

  // Handle verdict transitions: escalation toast, beep, proactive avatar line, and /api/why
  useEffect(() => {
    const prev = prevVerdictRef.current;
    prevVerdictRef.current = verdict;

    const ctx = buildMatchContext();
    const localWhy = generateFallbackWhy(ctx, personaId);
    setWhyLine(localWhy);
    setWhySource("fallback");

    // Fetch AI one-liner on verdict change or initial load
    let cancelled = false;
    fetch("/api/why", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona: personaId, matchContext: ctx })
    })
      .then((r) => (r.ok || r.status === 429 ? r.json() : null))
      .then((data: { text?: string; source?: string } | null) => {
        if (!cancelled && data?.text) {
          setWhyLine(data.text);
          setWhySource(data.source ?? "fallback");
        }
      })
      .catch(() => {});

    // Escalation check
    if (prev && verdictRank(verdict) > verdictRank(prev)) {
      const now = Date.now();
      const dndActive = now < dndUntilRef.current;

      if (!bossSafe && !dndActive) {
        setToastState({ visible: true, from: prev, to: verdict });

        if (beepEnabled && soundUnlocked && !muted && verdict === "DROP EVERYTHING") {
          playAlertBeep();
        }

        // Proactive line: max one per ~20s match-time / cooldown, respecting DND
        const ballsSince = Math.abs(safeIndex - lastProactiveBallRef.current);
        const msSince = now - lastProactiveTimeRef.current;
        if (ballsSince >= 4 && msSince >= 8000) {
          lastProactiveBallRef.current = safeIndex;
          lastProactiveTimeRef.current = now;
          const line = pickPersonaFallbackLine(
            personaId,
            emotionResult.emotion,
            safeIndex + currentEvent.runs
          );
          speakIfAllowed(line, personaId);
        }
      }
    } else if (!prev) {
      const initialLine = pickPersonaFallbackLine(
        personaId,
        emotionResult.emotion,
        safeIndex
      );
      setCaption(initialLine);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict, personaId, scenarioId]);

  const handleSelectScenario = useCallback((id: ScenarioId) => {
    const next = SimulatedMatchFeed.getScenario(id);
    prevVerdictRef.current = null;
    lastProactiveBallRef.current = -99;
    setScenarioId(id);
    setCurrentIndex(next.initialLiveIndex);
    setIsPlaying(true);
    setCatchupSummary(null);
    setAskAnswer(null);
    setToastState((t) => ({ ...t, visible: false }));
  }, []);

  const handleRequestCatchup = useCallback(
    async (oversAway: 2 | 5 | 10) => {
      setCatchupLoading(true);
      const ctx = buildMatchContext();
      const ballsLookback = oversAway * 6;
      const eventsWindow = scenario.events.slice(
        Math.max(0, safeIndex - ballsLookback + 1),
        safeIndex + 1
      );
      const localSummary = generateFallbackCatchup({
        oversAway,
        personaId,
        eventsWindow,
        latestContext: ctx
      });

      try {
        const res = await fetch("/api/catchup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            oversAway,
            persona: personaId,
            scenarioId,
            currentIndex: safeIndex,
            matchContext: ctx
          })
        });
        const data = (await res.json()) as { text?: string; source?: string };
        const finalText = data?.text || localSummary;
        setCatchupSummary(finalText);
        setCatchupSource(data?.source ?? "fallback");
        speakIfAllowed(finalText, personaId);
      } catch {
        setCatchupSummary(localSummary);
        setCatchupSource("fallback");
        speakIfAllowed(localSummary, personaId);
      } finally {
        setCatchupLoading(false);
      }
    },
    [buildMatchContext, personaId, safeIndex, scenario.events, scenarioId, speakIfAllowed]
  );

  const handleAsk = useCallback(
    async (question: string) => {
      setAskLoading(true);
      const ctx = buildMatchContext();
      const local = generateFallbackAsk({ question, personaId, context: ctx });

      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            persona: personaId,
            matchContext: ctx
          })
        });
        const data = (await res.json()) as {
          text?: string;
          source?: string;
          glossaryTerms?: string[];
        };
        const finalText = data?.text || local.answer;
        setAskAnswer(finalText);
        setAskSource(data?.source ?? "fallback");
        setAskGlossary(
          data?.glossaryTerms ?? local.glossaryMatches.map((g) => g.term)
        );
        speakIfAllowed(finalText, personaId);
      } catch {
        setAskAnswer(local.answer);
        setAskSource("fallback");
        setAskGlossary(local.glossaryMatches.map((g) => g.term));
        speakIfAllowed(local.answer, personaId);
      } finally {
        setAskLoading(false);
      }
    },
    [buildMatchContext, personaId, speakIfAllowed]
  );

  const getAudioAmplitude = useCallback(
    () => speechCtrlRef.current?.getAmplitude() ?? 0,
    []
  );

  const handleReaction = useCallback(
    (type: ReactionType) => {
      const reactionMap: Record<ReactionType, { emotion: EmotionState; line: string }> = {
        six: {
          emotion: "HYPED",
          line:
            personaId === "gully-uncle"
              ? "CHAKKA MAARO! Stadium ke bahar bhejo ball ko!"
              : "WHAT A HIT! Pure stadium energy right now!"
        },
        wicket: {
          emotion: "SHOCKED",
          line:
            personaId === "gully-uncle"
              ? "OUT HAI BHAI! Finger up, danda uda diya!"
              : "HUGE BREAKTHROUGH! Everything just swung on that wicket!"
        },
        umpire: {
          emotion: "CURIOUS",
          line:
            personaId === "gully-uncle"
              ? "Arre umpire ji chashma saaf karo, DRS lo jaldi!"
              : "Close call! Send it upstairs to the third umpire!"
        },
        clutch: {
          emotion: "HYPED",
          line:
            personaId === "gully-uncle"
              ? "ICE IN THE VEINS! Asli clutch player!"
              : "ICE COLD! Pure clutch execution under maximum pressure!"
        }
      };

      const picked = reactionMap[type];
      setReactionEmotion(picked.emotion);
      speakIfAllowed(picked.line, personaId);
      if (!bossSafe && soundUnlocked && !muted) {
        playReactionSound(type);
      }
      window.setTimeout(() => {
        setReactionEmotion(null);
      }, 2800);
    },
    [bossSafe, muted, personaId, soundUnlocked, speakIfAllowed]
  );

  if (bossSafe) {
    return (
      <BossSafeView
        dramaScore={dramaResult.score}
        verdict={verdict}
        runs={currentEvent.stateAfter.runs}
        wickets={currentEvent.stateAfter.wickets}
        overs={currentEvent.overLabel}
        winProb={currentWinProb}
        onExit={() => setBossSafe(false)}
      />
    );
  }

  const batTeam = getTeamById(currentEvent.stateAfter.battingTeamId);
  const activePersona = PERSONAS[personaId];
  const favTeamShort = getTeamById(stakes.favoriteTeamId).shortName;
  const capShort = getPlayerById(stakes.captainId)?.shortName ?? "Captain";

  return (
    <div className="relative min-h-screen bg-pitch-950 text-slate-100 overflow-x-hidden">
      {/* Subtle Stadium Floodlight Ambient Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-500/10 blur-[110px]" />
        <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-lime-electric/10 blur-[120px]" />
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-pitch-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime-electric font-display text-lg text-pitch-950">
              DD
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl leading-none tracking-wider text-white">
                DUGOUT DOST
              </h1>
              <p className="text-[10px] text-slate-400">
                Match Watch-Buddy · {scenario.title}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Persona selector */}
            <select
              aria-label="Select watch-buddy persona"
              value={personaId}
              onChange={(e) => handleChangePersona(e.target.value as PersonaId)}
              className="rounded-full border border-white/15 bg-pitch-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 focus:border-lime-electric focus:outline-none"
            >
              {PERSONA_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Enable sound / mute */}
            <button
              type="button"
              onClick={handleEnableOrToggleSound}
              aria-label={
                !soundUnlocked
                  ? "Enable sound"
                  : muted
                  ? "Unmute voice"
                  : "Mute voice"
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                soundUnlocked && !muted
                  ? "border-lime-electric/60 bg-lime-electric/15 text-lime-electric"
                  : "border-white/15 bg-pitch-900 text-slate-300 hover:text-white"
              }`}
            >
              {soundUnlocked && !muted ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>
                {!soundUnlocked ? "Enable sound" : muted ? "Muted" : "Sound On"}
              </span>
            </button>

            {/* My Stakes button */}
            <button
              type="button"
              onClick={() => setStakesOpen(true)}
              aria-label="Open My Stakes settings"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-pitch-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-lime-electric/50 focus:outline-none focus:ring-2 focus:ring-lime-electric"
            >
              <SlidersHorizontal className="h-3 w-3 text-lime-electric" />
              <span>{favTeamShort} · {capShort}</span>
            </button>

            {/* Glossary button */}
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              aria-label="Open Cricket Glossary"
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-pitch-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-lime-electric/50 focus:outline-none focus:ring-2 focus:ring-lime-electric"
            >
              <BookOpen className="h-3 w-3 text-sky-400" />
              <span>Glossary</span>
            </button>

            {/* Boss-Safe Mode button */}
            <button
              type="button"
              onClick={() => setBossSafe(true)}
              aria-label="Activate Boss-Safe Spreadsheet Mode (shortcut B)"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 focus:outline-none focus:ring-2 focus:ring-lime-electric"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Boss-Safe (B)</span>
            </button>

            <AiStatusBadge health={health} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6">
        {/* ABOVE THE FOLD HERO: Avatar + Drama Meter + Verdict + One-line Why */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <AvatarStage
              personaName={activePersona.name}
              emotion={displayedEmotion}
              actionHint={emotionResult.actionHint}
              caption={caption}
              isSpeaking={isSpeaking}
              getAudioAmplitude={getAudioAmplitude}
              audioAmplitude={audioAmplitude}
            />
            <ReactionBar onReact={handleReaction} />
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <DramaMeter
              score={dramaResult.score}
              verdict={verdict}
              whyLine={whyLine}
              whySource={whySource}
              breakdown={dramaResult.breakdown}
              beepEnabled={beepEnabled}
              onToggleBeep={() => setBeepEnabled((v) => !v)}
              onOpenStakes={() => setStakesOpen(true)}
            />

            <MatchControls
              scenarios={scenarios}
              scenario={scenario}
              currentIndex={safeIndex}
              currentEvent={currentEvent}
              recentEvents={recentEvents}
              fantasyScore={fantasyScore}
              isPlaying={isPlaying}
              speed={speed}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onChangeSpeed={setSpeed}
              onScrub={(idx) => {
                setIsPlaying(false);
                setCurrentIndex(idx);
              }}
              onRestart={() => {
                prevVerdictRef.current = null;
                setCurrentIndex(scenario.initialLiveIndex);
                setIsPlaying(true);
              }}
              onSelectScenario={handleSelectScenario}
              onOpenScorecard={() => setScorecardOpen(true)}
            />
          </div>
        </div>

        {/* Mobile section switcher tabs (visible < lg) */}
        <div className="flex gap-1.5 rounded-2xl border border-white/10 bg-pitch-900 p-1 lg:hidden">
          {(
            [
              { id: "timeline", label: "Timeline" },
              { id: "catchup", label: "Catch Me Up" },
              { id: "ask", label: "Ask Dost" }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                mobileTab === tab.id
                  ? "bg-lime-electric text-pitch-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* BELOW THE FOLD: Timeline, Catch Me Up, Ask */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className={`lg:col-span-6 ${
              mobileTab === "timeline" ? "block" : "hidden lg:block"
            }`}
          >
            <DramaTimeline
              events={scenario.events}
              winProbs={winProbs}
              moments={moments}
              currentIndex={safeIndex}
              battingTeamShort={batTeam.shortName}
              onJumpToBall={(idx) => {
                setIsPlaying(false);
                setCurrentIndex(idx);
              }}
            />
          </div>

          <div
            className={`lg:col-span-3 ${
              mobileTab === "catchup" ? "block" : "hidden lg:block"
            }`}
          >
            <CatchMeUp
              loading={catchupLoading}
              lastSummary={catchupSummary}
              lastSource={catchupSource}
              onRequestCatchup={handleRequestCatchup}
            />
          </div>

          <div
            className={`lg:col-span-3 ${
              mobileTab === "ask" ? "block" : "hidden lg:block"
            }`}
          >
            <AskPanel
              loading={askLoading}
              answer={askAnswer}
              source={askSource}
              glossaryTerms={askGlossary}
              onAsk={handleAsk}
            />
          </div>
        </div>
      </main>

      {/* Stakes Modal / Sheet */}
      <StakesSheet
        open={stakesOpen}
        stakes={stakes}
        onChangeStakes={handleUpdateStakes}
        onClose={() => setStakesOpen(false)}
      />

      {/* Browsable Glossary Drawer */}
      <GlossaryDrawer
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        onAskBuddy={(q) => {
          setMobileTab("ask");
          handleAsk(q);
        }}
      />

      {/* Live Match Scorecard Drawer */}
      <ScorecardDrawer
        open={scorecardOpen}
        state={currentEvent.stateAfter}
        stakes={stakes}
        onClose={() => setScorecardOpen(false)}
      />

      {/* Escalation Toast */}
      <EscalationToast
        visible={toastState.visible}
        fromVerdict={toastState.from}
        toVerdict={toastState.to}
        onCatchMeUp={() => {
          setToastState((t) => ({ ...t, visible: false }));
          setMobileTab("catchup");
          handleRequestCatchup(2);
        }}
        onDnd5Min={() => {
          dndUntilRef.current = Date.now() + 5 * 60 * 1000;
          setToastState((t) => ({ ...t, visible: false }));
        }}
        onDismiss={() => setToastState((t) => ({ ...t, visible: false }))}
      />
    </div>
  );
}

