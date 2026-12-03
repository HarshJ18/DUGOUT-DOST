import type { MatchFeed, MatchScenario, ScenarioId } from "@/lib/types";
import { getAllScenarios, getScenario } from "./generator";

/**
 * Drop-in skeleton for connecting a live cricket ball-by-ball API
 * to Dugout Dost's MatchFeed interface. Falls back to SimulatedMatchFeed
 * until a live endpoint adapter is configured.
 */
export function createLiveMatchFeedAdapter(apiBaseUrl: string): MatchFeed {
  return {
    id: `live-feed:${apiBaseUrl}`,
    name: "Live Cricket Feed Adapter",
    getScenarios(): MatchScenario[] {
      return getAllScenarios();
    },
    getScenario(id: ScenarioId): MatchScenario {
      return getScenario(id);
    }
  };
}

