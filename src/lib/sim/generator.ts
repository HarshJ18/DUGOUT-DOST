import type {
  BallEvent,
  BallTag,
  BatterStat,
  BowlerStat,
  MatchScenario,
  MatchState,
  ScenarioId,
  Team
} from "@/lib/types";
import { createSeededRng } from "./prng";
import { DELHI_DYNAMOS, MUMBAI_MARINERS } from "./teams";

interface ScriptedBall {
  runsOffBat: number;
  extras?: number;
  extraType?: "wide" | "noball" | "bye" | "legbye";
  wicket?: boolean;
  wicketKind?: "bowled" | "caught" | "lbw" | "runout" | "stumped";
  extraTags?: BallTag[];
  commentary?: string;
}

function cloneStats<T extends Record<string, object>>(obj: T): T {
  const out: Record<string, object> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = { ...v };
  }
  return out as T;
}

function makeBowlerRotation(bowlingTeam: Team, over: number): string {
  const bowlers = bowlingTeam.players.slice(6, 11); // 5 bowlers (indices 6..10)
  const pattern = [0, 1, 0, 1, 2, 3, 2, 4, 3, 4, 2, 3, 4, 2, 1, 3, 0, 1, 4, 0];
  return bowlers[pattern[over % pattern.length]].id;
}

function buildScenarioEvents(params: {
  scenarioId: ScenarioId;
  battingTeam: Team;
  bowlingTeam: Team;
  target: number;
  seed: number;
  scripted: Record<number, ScriptedBall>;
  mode: "thriller" | "collapse" | "snooze";
}): BallEvent[] {
  const { scenarioId, battingTeam, bowlingTeam, target, seed, scripted, mode } = params;
  const rng = createSeededRng(seed);

  const batterStats: Record<string, BatterStat> = {};
  for (const p of battingTeam.players) {
    batterStats[p.id] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  }

  const bowlerStats: Record<string, BowlerStat> = {};
  for (const p of bowlingTeam.players) {
    bowlerStats[p.id] = { runs: 0, balls: 0, wickets: 0 };
  }

  let nextBatterIdx = 2;
  let strikerId = battingTeam.players[0].id;
  let nonStrikerId = battingTeam.players[1].id;
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let prevBallWicket = false;
  let consecutiveWicketBowler: string | null = null;
  let isComplete = false;
  let resultText: string | null = null;

  const events: BallEvent[] = [];
  let index = 0;

  while (legalBalls < 120 && wickets < 10 && !isComplete) {
    const over = Math.floor(legalBalls / 6);
    const ballInOver = (legalBalls % 6) + 1;
    const bowlerId = makeBowlerRotation(bowlingTeam, over);
    const bowlerObj = bowlingTeam.players.find((p) => p.id === bowlerId)!;
    const strikerObj = battingTeam.players.find((p) => p.id === strikerId)!;

    const override = scripted[index];
    let runsOffBat = 0;
    let extras = 0;
    let extraType: ScriptedBall["extraType"] | undefined;
    let wicket = false;
    let wicketKind: ScriptedBall["wicketKind"] | undefined;
    const extraTags: BallTag[] = override?.extraTags ? [...override.extraTags] : [];
    let commentary = override?.commentary ?? "";

    if (override) {
      runsOffBat = override.runsOffBat;
      extras = override.extras ?? 0;
      extraType = override.extraType;
      wicket = Boolean(override.wicket);
      wicketKind = override.wicketKind;
    } else {
      const r = rng();
      if (mode === "snooze") {
        if (r < 0.42) runsOffBat = 0;
        else if (r < 0.85) runsOffBat = 1;
        else if (r < 0.96) runsOffBat = 2;
        else runsOffBat = 4;
      } else if (mode === "collapse") {
        if (over < 4) {
          if (r < 0.5) runsOffBat = 0;
          else if (r < 0.8) runsOffBat = 1;
          else runsOffBat = 4;
        } else {
          if (r < 0.28) runsOffBat = 0;
          else if (r < 0.65) runsOffBat = 1;
          else if (r < 0.78) runsOffBat = 2;
          else if (r < 0.91) runsOffBat = 4;
          else if (r < 0.97) runsOffBat = 6;
          else {
            wicket = true;
            wicketKind = "caught";
          }
        }
      } else {
        // thriller baseline for earlier overs
        if (r < 0.3) runsOffBat = 0;
        else if (r < 0.65) runsOffBat = 1;
        else if (r < 0.77) runsOffBat = 2;
        else if (r < 0.9) runsOffBat = 4;
        else if (r < 0.97) runsOffBat = 6;
        else {
          wicket = true;
          wicketKind = r < 0.985 ? "caught" : "bowled";
        }
      }
    }

    const isWide = extraType === "wide";
    const isNoball = extraType === "noball";
    const legalIncrement = isWide || isNoball ? 0 : 1;

    const totalBallRuns = runsOffBat + extras;
    runs += totalBallRuns;

    if (!isWide) {
      batterStats[strikerId].balls += 1;
      batterStats[strikerId].runs += runsOffBat;
      if (runsOffBat === 4) batterStats[strikerId].fours += 1;
      if (runsOffBat === 6) batterStats[strikerId].sixes += 1;
    }

    bowlerStats[bowlerId].runs += totalBallRuns;
    if (legalIncrement === 1) {
      bowlerStats[bowlerId].balls += 1;
      legalBalls += 1;
    }

    // Check milestone (50 or 100)
    const batRuns = batterStats[strikerId].runs;
    if (!isWide && ((batRuns >= 50 && batRuns - runsOffBat < 50) || (batRuns >= 100 && batRuns - runsOffBat < 100))) {
      if (!extraTags.includes("MILESTONE")) extraTags.push("MILESTONE");
    }

    let dismissedBatterId: string | undefined;
    let hatTrickPending = false;
    if (wicket) {
      wickets += 1;
      dismissedBatterId = strikerId;
      batterStats[strikerId].out = true;
      if (wicketKind !== "runout") {
        bowlerStats[bowlerId].wickets += 1;
      }
      if (prevBallWicket && consecutiveWicketBowler === bowlerId) {
        hatTrickPending = true;
        if (!extraTags.includes("HATTRICK_BALL")) extraTags.push("HATTRICK_BALL");
      }
      prevBallWicket = true;
      consecutiveWicketBowler = bowlerId;
    } else if (legalIncrement === 1) {
      prevBallWicket = false;
      consecutiveWicketBowler = null;
    }

    let primaryTag: BallTag = "DOT";
    if (wicket) primaryTag = "WICKET";
    else if (isWide) primaryTag = "WIDE";
    else if (isNoball) primaryTag = "NOBALL";
    else if (runsOffBat === 6) primaryTag = "SIX";
    else if (runsOffBat === 4) primaryTag = "FOUR";
    else if (runsOffBat === 3) primaryTag = "TRIPLE";
    else if (runsOffBat === 2) primaryTag = "DOUBLE";
    else if (runsOffBat === 1) primaryTag = "SINGLE";

    const tags: BallTag[] = [primaryTag, ...extraTags.filter((t) => t !== primaryTag)];

    if (!commentary) {
      if (wicket) {
        commentary = `OUT! ${bowlerObj.shortName} strikes — ${strikerObj.shortName} is ${wicketKind ?? "caught"}!`;
      } else if (runsOffBat === 6) {
        commentary = `MAXIMUM! ${strikerObj.shortName} launches ${bowlerObj.shortName} deep over mid-wicket for SIX!`;
      } else if (runsOffBat === 4) {
        commentary = `FOUR! ${strikerObj.shortName} threads the gap past cover off ${bowlerObj.shortName}.`;
      } else if (isWide) {
        commentary = `Wide called down leg side by ${bowlerObj.shortName}.`;
      } else if (totalBallRuns === 0) {
        commentary = `Dot ball. ${bowlerObj.shortName} hits a tight length to ${strikerObj.shortName}.`;
      } else {
        commentary = `${totalBallRuns} run${totalBallRuns > 1 ? "s" : ""} rotated by ${strikerObj.shortName} off ${bowlerObj.shortName}.`;
      }
    }

    // Rotate batter on dismissal or odd runs
    if (wicket && wickets < 10 && nextBatterIdx < battingTeam.players.length) {
      strikerId = battingTeam.players[nextBatterIdx].id;
      nextBatterIdx += 1;
    } else if (runsOffBat % 2 === 1) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    // End of over strike swap
    if (legalIncrement === 1 && legalBalls % 6 === 0 && !isComplete) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    if (runs >= target) {
      isComplete = true;
      resultText = `${battingTeam.name} won by ${10 - wickets} wicket${10 - wickets === 1 ? "" : "s"}`;
    } else if (wickets >= 10 || legalBalls >= 120) {
      isComplete = true;
      const margin = target - 1 - runs;
      if (margin === 0) {
        resultText = "Match tied! Super Over beckons!";
      } else {
        resultText = `${bowlingTeam.name} won by ${margin} run${margin === 1 ? "" : "s"}`;
      }
    }

    const overLabel = `${over}.${ballInOver}`;

    const stateAfter: MatchState = {
      scenarioId,
      innings: 2,
      battingTeamId: battingTeam.id,
      bowlingTeamId: bowlingTeam.id,
      runs,
      wickets,
      legalBalls,
      target,
      strikerId,
      nonStrikerId,
      bowlerId,
      batterStats: cloneStats(batterStats),
      bowlerStats: cloneStats(bowlerStats),
      hatTrickPending,
      isComplete,
      resultText
    };

    events.push({
      id: `${scenarioId}-${index}`,
      index,
      innings: 2,
      over,
      ball: ballInOver,
      overLabel,
      batterId: strikerObj.id,
      batter: strikerObj.name,
      nonStrikerId,
      bowlerId: bowlerObj.id,
      bowler: bowlerObj.name,
      runs: totalBallRuns,
      runsOffBat,
      extras,
      extraType,
      wicket,
      wicketKind,
      dismissedBatterId,
      tag: primaryTag,
      tags,
      commentary,
      stateAfter
    });

    index += 1;
  }

  return events;
}

function createLastOverThriller(): MatchScenario {
  // Script the first 84 balls? No, let's script overs 14..19 (balls 84..119) carefully
  // First 84 balls (14 overs) generated with seed 1042, then we calibrate target = runsAfter84 + 60!
  // Let's do a two-pass or exact calibration so at ball 114 (start of final over) exactly 14 runs are needed!
  const baseEvents = buildScenarioEvents({
    scenarioId: "last-over-thriller",
    battingTeam: MUMBAI_MARINERS,
    bowlingTeam: DELHI_DYNAMOS,
    target: 999,
    seed: 1042,
    scripted: {},
    mode: "thriller"
  });

  // Look at score after ball 83 (end of 14 overs = 84 legal balls)
  const at84 = baseEvents[83]?.stateAfter;
  const runsAt84 = at84 ? at84.runs : 112;
  // Let's script balls 84..119 (36 balls = 6 overs: overs 15..20)
  // Total runs scored in balls 84..113 (30 balls, overs 15..19): let's sum them so we know exact target!
  const climax30: ScriptedBall[] = [
    // Over 15 (84..89) - 9 runs
    { runsOffBat: 1 },
    { runsOffBat: 4, commentary: "CRACKED! Clean punch through extra cover for FOUR!" },
    { runsOffBat: 0 },
    { runsOffBat: 2 },
    { runsOffBat: 1 },
    { runsOffBat: 1 },
    // Over 16 (90..95) - 11 runs + DRS controversy
    { runsOffBat: 0, extraTags: ["DRS", "CONTROVERSY"], commentary: "HUGE LBW appeal! Umpire shakes his head — Delhi go upstairs for DRS! Tracking shows umpire's call: NOT OUT!" },
    { runsOffBat: 6, commentary: "DISPATCHED! Tension boils over and it's launched 88m into the stands for SIX!" },
    { runsOffBat: 1 },
    { runsOffBat: 0 },
    { runsOffBat: 4, commentary: "Slashed over backward point for FOUR! Crowd is roaring!" },
    { runsOffBat: 0 },
    // Over 17 (96..101) - 7 runs + Wicket
    { runsOffBat: 1 },
    { runsOffBat: 0, wicket: true, wicketKind: "caught", commentary: "GONE! Top-edge hangs in the night sky and deep square leg gobbles it up!" },
    { runsOffBat: 1 },
    { runsOffBat: 4, commentary: "Pressure-relieving FOUR! Driven straight past the non-striker!" },
    { runsOffBat: 0 },
    { runsOffBat: 1 },
    // Over 18 (102..107) - 11 runs
    { runsOffBat: 2 },
    { runsOffBat: 6, commentary: "BOOM! Picked the slower ball early and deposited it over long-on for SIX!" },
    { runsOffBat: 0 },
    { runsOffBat: 1 },
    { runsOffBat: 2 },
    { runsOffBat: 0, extraTags: ["CONTROVERSY"], commentary: "Bouncer flies over the batter's helmet — heated words with the bowler, umpire steps in!" },
    // Over 19 (108..113) - 8 runs + Wicket
    { runsOffBat: 1 },
    { runsOffBat: 4, commentary: "SCOOPED! Fine past short fine-leg for FOUR!" },
    { runsOffBat: 0, wicket: true, wicketKind: "bowled", commentary: "CASTLED! Yorker right under the bat — the stumps are shattered!" },
    { runsOffBat: 1 },
    { runsOffBat: 2 },
    { runsOffBat: 0 }
  ];

  // Final Over (Over 20, balls 114..119): target needs 14 off 6!
  // Let's score 15 in the final over so they win on ball 19.6 (needed 14, scored 1+0+6+0+4+4 = 15 or 0+6+0+4+1+4 = 15)!
  const finalOver: ScriptedBall[] = [
    { runsOffBat: 0, commentary: "19.1: Dot ball! 14 needed off 5 — yorker right in the blockhole!" },
    { runsOffBat: 6, commentary: "19.2: SIX!! Clean swing down the ground! 8 needed off 4 balls!" },
    { runsOffBat: 0, wicket: true, wicketKind: "caught", commentary: "19.3: WICKET!! Caught on the boundary rope! 8 needed off 3 — pure chaos!" },
    { runsOffBat: 4, commentary: "19.4: FOUR!! Sliced past backward point! 4 needed off 2 balls!" },
    { runsOffBat: 1, extraTags: ["DRS"], commentary: "19.5: Quick single! Direct hit — third umpire run-out check... SAFE by an inch! 3 needed off 1!" },
    { runsOffBat: 4, commentary: "19.6: FOUR OVER EXTRA COVER!! Mumbai Mariners pull off an unforgettable final-ball heist!" }
  ];

  const scripted: Record<number, ScriptedBall> = {};
  // Ensure pre-climax wickets stay below 7 so final over always executes cleanly
  for (let i = 0; i < 84; i++) {
    const ev = baseEvents[i];
    if (ev && ev.wicket && i > 60) {
      scripted[i] = { runsOffBat: 1 };
    }
  }
  climax30.forEach((b, idx) => {
    scripted[84 + idx] = b;
  });
  finalOver.forEach((b, idx) => {
    scripted[114 + idx] = b;
  });

  // First compute exact runs at ball 113 with dummy target 999
  const dryRun = buildScenarioEvents({
    scenarioId: "last-over-thriller",
    battingTeam: MUMBAI_MARINERS,
    bowlingTeam: DELHI_DYNAMOS,
    target: 999,
    seed: 1042,
    scripted,
    mode: "thriller"
  });
  const runsBeforeFinalOver = dryRun[113]?.stateAfter.runs ?? runsAt84 + 46;
  const exactTarget = runsBeforeFinalOver + 14; // Exactly 14 needed off final over!

  const events = buildScenarioEvents({
    scenarioId: "last-over-thriller",
    battingTeam: MUMBAI_MARINERS,
    bowlingTeam: DELHI_DYNAMOS,
    target: exactTarget,
    seed: 1042,
    scripted,
    mode: "thriller"
  });

  return {
    id: "last-over-thriller",
    title: "Last-Over Thriller",
    subtitle: "MM chasing vs DD — 14 needed off the final over",
    venue: "Marine Drive Stadium, Mumbai",
    teams: [MUMBAI_MARINERS, DELHI_DYNAMOS],
    target: exactTarget,
    initialLiveIndex: 86,
    events
  };
}

function createTopOrderCollapse(): MatchScenario {
  // Delhi Dynamos chasing 174 vs Mumbai Mariners
  // Over 2-3 (balls 6..19): 3 wickets in 8 balls + comeback attempt!
  const scripted: Record<number, ScriptedBall> = {
    6: { runsOffBat: 4, commentary: "Cracking cover drive to start the second over!" },
    7: { runsOffBat: 0, wicket: true, wicketKind: "bowled", commentary: "BOWLED HIM! In-swinger clips the top of off-stump!" },
    8: { runsOffBat: 0, wicket: true, wicketKind: "lbw", extraTags: ["HATTRICK_BALL"], commentary: "PLUMB LBW! Two in two — hat-trick ball coming up!" },
    9: { runsOffBat: 0, extraTags: ["HATTRICK_BALL"], commentary: "Hat-trick ball! Leaves outside off by a whisker — massive gasp!" },
    10: { runsOffBat: 1 },
    11: { runsOffBat: 0 },
    12: { runsOffBat: 0, commentary: "Tight line outside off, batter plays and misses." },
    13: { runsOffBat: 0, wicket: true, wicketKind: "caught", commentary: "ANOTHER ONE! Edged to slip — 3 wickets in 7 balls, total collapse!" },
    14: { runsOffBat: 0, extraTags: ["DRS"], commentary: "Loud appeal for caught behind! DRS confirms faint daylight — survives!" },
    15: { runsOffBat: 4, commentary: "Counter-punch! Driven past mid-off for FOUR!" },
    16: { runsOffBat: 4, commentary: "Back-to-back boundaries! The rebuild begins!" },
    17: { runsOffBat: 6, commentary: "SIX! Audacious pull over deep backward square!" },
    18: { runsOffBat: 1 },
    19: { runsOffBat: 4, commentary: "19 off the over! Comeback is officially ON!" }
  };

  const events = buildScenarioEvents({
    scenarioId: "top-order-collapse",
    battingTeam: DELHI_DYNAMOS,
    bowlingTeam: MUMBAI_MARINERS,
    target: 174,
    seed: 2077,
    scripted,
    mode: "collapse"
  });

  return {
    id: "top-order-collapse",
    title: "Top-Order Collapse",
    subtitle: "DD lose 3 wickets in 2 overs, then launch a counter-attack",
    venue: "Yamuna Oval, Delhi",
    teams: [DELHI_DYNAMOS, MUMBAI_MARINERS],
    target: 174,
    initialLiveIndex: 5,
    events
  };
}

function createSnoozeFest(): MatchScenario {
  // One-sided, low drama: DD chasing 98 against MM, cruising effortlessly
  const scripted: Record<number, ScriptedBall> = {
    1: { runsOffBat: 4, commentary: "Clipped through square leg for four." },
    4: { runsOffBat: 6, commentary: "Lofted clean over mid-on for six." },
    8: { runsOffBat: 4, commentary: "Punched through covers for four." },
    12: { runsOffBat: 4, commentary: "Guided past point for four." },
    16: { runsOffBat: 4, commentary: "Timed sweetly through mid-wicket." }
  };
  // Ensure zero wickets and calm singles/dots from ball 20 onward so drama stays <20 (IGNORE)
  for (let i = 20; i < 115; i++) {
    scripted[i] = {
      runsOffBat: i % 3 === 0 ? 0 : 1,
      commentary:
        i % 3 === 0
          ? "Gentle push back to the bowler. Routine dot ball."
          : "Tapped into the leg side for an easy single. No urgency needed."
    };
  }

  const events = buildScenarioEvents({
    scenarioId: "snooze-fest",
    battingTeam: DELHI_DYNAMOS,
    bowlingTeam: MUMBAI_MARINERS,
    target: 98,
    seed: 3099,
    scripted,
    mode: "snooze"
  });

  return {
    id: "snooze-fest",
    title: "Snooze Fest",
    subtitle: "One-sided cruise — proves the meter tells you to IGNORE",
    venue: "Yamuna Oval, Delhi",
    teams: [DELHI_DYNAMOS, MUMBAI_MARINERS],
    target: 98,
    initialLiveIndex: 66,
    events
  };
}

const SCENARIO_CACHE: Record<ScenarioId, MatchScenario> = {
  "last-over-thriller": createLastOverThriller(),
  "top-order-collapse": createTopOrderCollapse(),
  "snooze-fest": createSnoozeFest()
};

export function getScenario(id: ScenarioId): MatchScenario {
  return SCENARIO_CACHE[id];
}

export function getAllScenarios(): MatchScenario[] {
  return [
    SCENARIO_CACHE["last-over-thriller"],
    SCENARIO_CACHE["top-order-collapse"],
    SCENARIO_CACHE["snooze-fest"]
  ];
}

