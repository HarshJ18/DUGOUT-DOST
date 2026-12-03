export type ScenarioId =
  | "last-over-thriller"
  | "top-order-collapse"
  | "snooze-fest";

export type Verdict = "IGNORE" | "GLANCE" | "WATCH NOW" | "DROP EVERYTHING";

export type EmotionState =
  | "CHILL"
  | "CURIOUS"
  | "TENSE"
  | "HYPED"
  | "SHOCKED"
  | "GUTTED";

export type EmotionActionHint = "none" | "dismiss" | "angry";

export type PersonaId =
  | "gully-uncle"
  | "calm-analyst"
  | "nervous-mom"
  | "newbie-guide";

export interface Player {
  id: string;
  name: string;
  shortName: string;
  role: "BAT" | "BOWL" | "ALL" | "WK";
  teamId: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  players: Player[];
}

export interface BatterStat {
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
}

export interface BowlerStat {
  runs: number;
  balls: number;
  wickets: number;
}

export interface MatchState {
  scenarioId: ScenarioId;
  innings: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  target: number | null;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batterStats: Record<string, BatterStat>;
  bowlerStats: Record<string, BowlerStat>;
  hatTrickPending: boolean;
  isComplete: boolean;
  resultText: string | null;
}

export type BallTag =
  | "DOT"
  | "SINGLE"
  | "DOUBLE"
  | "TRIPLE"
  | "FOUR"
  | "SIX"
  | "WICKET"
  | "WIDE"
  | "NOBALL"
  | "DRS"
  | "CONTROVERSY"
  | "MILESTONE"
  | "HATTRICK_BALL";

export interface BallEvent {
  id: string;
  index: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  overLabel: string;
  batterId: string;
  batter: string;
  nonStrikerId: string;
  bowlerId: string;
  bowler: string;
  runs: number;
  runsOffBat: number;
  extras: number;
  extraType?: "wide" | "noball" | "bye" | "legbye";
  wicket: boolean;
  wicketKind?: "bowled" | "caught" | "lbw" | "runout" | "stumped";
  dismissedBatterId?: string;
  tag: BallTag;
  tags: BallTag[];
  commentary: string;
  stateAfter: MatchState;
}

export interface UserStakes {
  favoriteTeamId: string;
  captainId: string;
  viceCaptainId: string;
}

export interface DramaBreakdown {
  winProbSwing: number;
  wicketImpact: number;
  boundaryCluster: number;
  pressure: number;
  deathMultiplierApplied: boolean;
  milestoneProximity: number;
  stakesBoost: number;
  stakesReason: string | null;
}

export interface DramaResult {
  score: number;
  breakdown: DramaBreakdown;
}

export interface MomentCard {
  id: string;
  ballIndex: number;
  overLabel: string;
  title: string;
  description: string;
  severity: "high" | "medium" | "milestone";
  tag: string;
}

export interface GlossaryEntry {
  term: string;
  aliases: string[];
  category: string;
  simpleDefinition: string;
  analogy: string;
}

export interface MatchScenario {
  id: ScenarioId;
  title: string;
  subtitle: string;
  venue: string;
  teams: [Team, Team];
  target: number | null;
  initialLiveIndex: number;
  events: BallEvent[];
}

export interface MatchFeed {
  id: string;
  name: string;
  getScenarios(): MatchScenario[];
  getScenario(id: ScenarioId): MatchScenario;
}

export interface ServiceHealth {
  gemini: "live" | "fallback";
  groq_stt: "live" | "fallback";
  groq_llm: "live" | "fallback";
  tts: "live" | "fallback";
  avatar: "live" | "fallback";
}

