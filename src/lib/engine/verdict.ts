import type { Verdict } from "@/lib/types";

const HYSTERESIS_BAND = 4;

/**
 * Maps Drama Score (0-100) to Verdict with hysteresis when stepping down
 * so scores oscillating near a boundary do not flicker.
 *
 * Thresholds:
 *   < 25  -> IGNORE
 *   25-54 -> GLANCE
 *   55-79 -> WATCH NOW
 *   80+   -> DROP EVERYTHING
 */
export function verdictWithHysteresis(
  score: number,
  prevVerdict?: Verdict | null
): Verdict {
  const rawVerdict: Verdict =
    score >= 80
      ? "DROP EVERYTHING"
      : score >= 55
      ? "WATCH NOW"
      : score >= 25
      ? "GLANCE"
      : "IGNORE";

  if (!prevVerdict) return rawVerdict;

  const rank: Record<Verdict, number> = {
    IGNORE: 0,
    GLANCE: 1,
    "WATCH NOW": 2,
    "DROP EVERYTHING": 3
  };

  // Escalations happen immediately
  if (rank[rawVerdict] >= rank[prevVerdict]) {
    return rawVerdict;
  }

  // De-escalation requires clearing the hysteresis band
  if (prevVerdict === "DROP EVERYTHING" && score >= 80 - HYSTERESIS_BAND) {
    return "DROP EVERYTHING";
  }
  if (prevVerdict === "WATCH NOW" && score >= 55 - HYSTERESIS_BAND) {
    return "WATCH NOW";
  }
  if (prevVerdict === "GLANCE" && score >= 25 - HYSTERESIS_BAND) {
    return "GLANCE";
  }

  return rawVerdict;
}

export function verdictRank(v: Verdict): number {
  switch (v) {
    case "IGNORE":
      return 0;
    case "GLANCE":
      return 1;
    case "WATCH NOW":
      return 2;
    case "DROP EVERYTHING":
      return 3;
  }
}

