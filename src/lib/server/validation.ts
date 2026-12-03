import type { PersonaId, Verdict } from "@/lib/types";
import type { MatchContextPayload } from "@/lib/fallbacks";

const VALID_PERSONAS: PersonaId[] = [
  "gully-uncle",
  "calm-analyst",
  "nervous-mom",
  "newbie-guide"
];

const VALID_VERDICTS: Verdict[] = [
  "IGNORE",
  "GLANCE",
  "WATCH NOW",
  "DROP EVERYTHING"
];

export function isValidPersona(val: unknown): val is PersonaId {
  return typeof val === "string" && VALID_PERSONAS.includes(val as PersonaId);
}

export function sanitizePersona(val: unknown): PersonaId {
  return isValidPersona(val) ? val : "gully-uncle";
}

export async function readJsonBodySafe(
  req: Request,
  maxBytes = 64 * 1024
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; message: string }> {
  const contentLength = req.headers.get("content-length");
  if (contentLength) {
    const parsedLen = Number.parseInt(contentLength, 10);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, message: "Payload too large" };
    }
  }

  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw, "utf8") > maxBytes) {
      return { ok: false, status: 413, message: "Payload too large" };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, message: "Expected JSON object" };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, message: "Invalid JSON body" };
  }
}

function asFiniteNumber(val: unknown, fallback: number): number {
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

function asSafeString(val: unknown, fallback: string, maxLen = 120): string {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

export function sanitizeMatchContext(raw: unknown): MatchContextPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const rawEvents = Array.isArray(obj.recentEvents) ? obj.recentEvents.slice(-30) : [];
  const recentEvents = rawEvents
    .filter((ev): ev is Record<string, unknown> => Boolean(ev && typeof ev === "object"))
    .map((ev) => ({
      overLabel: asSafeString(ev.overLabel, "0.0", 12),
      batter: asSafeString(ev.batter, "Batter", 40),
      bowler: asSafeString(ev.bowler, "Bowler", 40),
      runs: asFiniteNumber(ev.runs, 0),
      wicket: Boolean(ev.wicket),
      tag: asSafeString(ev.tag, "DOT", 24),
      commentary: asSafeString(ev.commentary, "", 200)
    }));

  const rawVerdict = obj.verdict;
  const verdict: Verdict =
    typeof rawVerdict === "string" && VALID_VERDICTS.includes(rawVerdict as Verdict)
      ? (rawVerdict as Verdict)
      : "GLANCE";

  return {
    scenarioTitle: asSafeString(obj.scenarioTitle, "Live T20 Match", 60),
    battingTeam: asSafeString(obj.battingTeam, "Mumbai Mariners", 40),
    bowlingTeam: asSafeString(obj.bowlingTeam, "Delhi Dynamos", 40),
    runs: asFiniteNumber(obj.runs, 0),
    wickets: asFiniteNumber(obj.wickets, 0),
    overs: asSafeString(obj.overs, "0.0", 12),
    target: typeof obj.target === "number" && Number.isFinite(obj.target) ? obj.target : null,
    ballsLeft: asFiniteNumber(obj.ballsLeft, 120),
    winProb: asFiniteNumber(obj.winProb, 50),
    dramaScore: asFiniteNumber(obj.dramaScore, 30),
    verdict,
    strikerName: asSafeString(obj.strikerName, "Batter", 40),
    strikerRuns: asFiniteNumber(obj.strikerRuns, 0),
    strikerBalls: asFiniteNumber(obj.strikerBalls, 0),
    bowlerName: asSafeString(obj.bowlerName, "Bowler", 40),
    breakdown:
      obj.breakdown && typeof obj.breakdown === "object"
        ? (obj.breakdown as MatchContextPayload["breakdown"])
        : undefined,
    recentEvents
  };
}

