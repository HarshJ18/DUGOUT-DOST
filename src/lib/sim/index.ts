import type { MatchFeed, MatchScenario, ScenarioId } from "@/lib/types";
import { getAllScenarios, getScenario } from "./generator";

export const SimulatedMatchFeed: MatchFeed = {
  id: "simulated-t20-v1",
  name: "Dugout Dost Deterministic T20 Feed",
  getScenarios(): MatchScenario[] {
    return getAllScenarios();
  },
  getScenario(id: ScenarioId): MatchScenario {
    return getScenario(id);
  }
};

export { getAllScenarios, getScenario } from "./generator";
export { TEAMS, MUMBAI_MARINERS, DELHI_DYNAMOS, getPlayerById, getTeamById } from "./teams";

