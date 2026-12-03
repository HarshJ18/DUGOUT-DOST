let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a short crisp two-tone WebAudio alert beep (no external audio files)
 * when Drama Meter escalates to DROP EVERYTHING and the user enabled beeps.
 */
export function playAlertBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    // Ignore audio errors when device unavailable
  }
}

export type ReactionType = "six" | "wicket" | "umpire" | "clutch";

/**
 * Plays a short WebAudio stadium synth stinger for solo-watch reactions.
 */
export function playReactionSound(type: ReactionType): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === "six" || type === "clutch") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    } else if (type === "wicket") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    } else {
      osc.type = "square";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.setValueAtTime(260, now + 0.08);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // ignore
  }
}

export interface AudioMeter {
  getAmplitude: () => number;
  cleanup: () => void;
}

/**
 * Attaches a WebAudio AnalyserNode to an HTMLAudioElement to drive
 * amplitude-reactive head nods and speech-bubble pulsing.
 */
export function createAudioElementMeter(audioEl: HTMLAudioElement): AudioMeter {
  const ctx = getAudioContext();
  if (!ctx) {
    return { getAmplitude: () => 0.35, cleanup: () => {} };
  }

  try {
    const source = ctx.createMediaElementSource(audioEl);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.75;
    source.connect(analyser);
    analyser.connect(ctx.destination);

    const data = new Uint8Array(analyser.frequencyBinCount);
    return {
      getAmplitude: () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        const bins = Math.min(data.length, 24);
        for (let i = 0; i < bins; i++) sum += data[i];
        return Math.min(1, sum / (bins * 140));
      },
      cleanup: () => {
        try {
          source.disconnect();
          analyser.disconnect();
        } catch {
          // ignore
        }
      }
    };
  } catch {
    return { getAmplitude: () => 0.35, cleanup: () => {} };
  }
}

