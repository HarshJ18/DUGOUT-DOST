import type { BallEvent, MomentCard, UserStakes } from "@/lib/types";
import { getPlayerById } from "@/lib/sim/teams";

/**
 * Scans ball-by-ball history and precomputed win probabilities to emit
 * key Moment Cards for the Drama Timeline.
 */
export function detectMoments(
  events: BallEvent[],
  winProbs: number[],
  userStakes: UserStakes
): MomentCard[] {
  const moments: MomentCard[] = [];
  let lastClusterIndex = -10;
  let lastSwingIndex = -10;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];

    // 1. Wicket cluster: 3 wickets in <= 12 balls (2 overs) or 2 in 2 balls
    const windowStart = Math.max(0, i - 11);
    const windowWickets = events.slice(windowStart, i + 1).filter((e) => e.wicket).length;
    if (ev.wicket && windowWickets >= 3 && i - lastClusterIndex >= 8) {
      lastClusterIndex = i;
      moments.push({
        id: `moment-collapse-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: `${windowWickets} wickets in ${i - windowStart + 1} balls`,
        description: `Massive collapse triggered at ${ev.overLabel} — ${ev.bowler} & co. rip through the order.`,
        severity: "high",
        tag: "COLLAPSE"
      });
      continue;
    }

    // 2. Hat-trick chance
    if (ev.tags.includes("HATTRICK_BALL") && ev.wicket) {
      moments.push({
        id: `moment-hattrick-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: "Hat-trick ball incoming!",
        description: `${ev.bowler} takes 2 in 2 — next delivery is for the hat-trick!`,
        severity: "high",
        tag: "HAT-TRICK"
      });
    }

    // 3. Big Win Probability swing over last 6 balls
    const lookbackIdx = Math.max(0, i - 6);
    const swing = Math.abs((winProbs[i] ?? 50) - (winProbs[lookbackIdx] ?? 50));
    if (swing >= 16 && i - lastSwingIndex >= 6) {
      lastSwingIndex = i;
      moments.push({
        id: `moment-swing-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: `Win prob swung ${Math.round(swing)}%`,
        description: `${ev.overLabel}: ${ev.commentary}`,
        severity: swing >= 24 ? "high" : "medium",
        tag: "SWING"
      });
    }

    // 4. Milestone (50 or 100)
    if (ev.tags.includes("MILESTONE")) {
      const batRuns = ev.stateAfter.batterStats[ev.batterId]?.runs ?? 0;
      const milestone = batRuns >= 100 ? 100 : 50;
      const isCap = ev.batterId === userStakes.captainId;
      const isVC = ev.batterId === userStakes.viceCaptainId;
      const prefix = isCap ? "Captain " : isVC ? "Vice-Captain " : "";
      const playerName = getPlayerById(ev.batterId)?.shortName ?? ev.batter;
      moments.push({
        id: `moment-milestone-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: `${prefix}${playerName} reaches ${milestone}!`,
        description: `${playerName} raises the bat on ${batRuns} runs at ${ev.overLabel}.`,
        severity: "milestone",
        tag: `${milestone}`
      });
    }

    // 5. DRS / Umpire controversy
    if (ev.tags.includes("CONTROVERSY") || ev.tags.includes("DRS")) {
      moments.push({
        id: `moment-drs-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: ev.tags.includes("CONTROVERSY") ? "Heated flashpoint!" : "DRS Review Drama",
        description: ev.commentary,
        severity: "medium",
        tag: ev.tags.includes("CONTROVERSY") ? "FLASHPOINT" : "DRS"
      });
    }

    // 6. Final over start
    if (ev.over === 19 && ev.ball === 1) {
      const target = ev.stateAfter.target;
      const prevRuns = i > 0 ? events[i - 1].stateAfter.runs : 0;
      const needed = target !== null ? Math.max(0, target - prevRuns) : null;
      moments.push({
        id: `moment-finalover-${i}`,
        ballIndex: i,
        overLabel: ev.overLabel,
        title: needed !== null ? `${needed} needed off the final over` : "Final over begins!",
        description: `Last 6 balls of the match — everything on the line.`,
        severity: "high",
        tag: "FINAL OVER"
      });
    }
  }

  return moments;
}

