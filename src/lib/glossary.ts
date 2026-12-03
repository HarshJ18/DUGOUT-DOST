import glossaryData from "./glossary.json";
import type { GlossaryEntry } from "./types";

const GLOSSARY: GlossaryEntry[] = glossaryData as GlossaryEntry[];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenOverlapScore(queryTokens: string[], targetText: string): number {
  const targetNorm = normalize(targetText);
  let score = 0;
  for (const tok of queryTokens) {
    if (tok.length < 2) continue;
    if (targetNorm.includes(tok)) {
      score += tok.length >= 4 ? 3 : 1.5;
    }
  }
  return score;
}

/**
 * Keyword + lightweight fuzzy retrieval over the local 60+ term cricket glossary.
 * No vector DB required.
 */
export function searchGlossary(query: string, limit = 3): GlossaryEntry[] {
  const normQuery = normalize(query);
  if (!normQuery) return [];
  const queryTokens = normQuery.split(" ").filter(Boolean);

  const scored = GLOSSARY.map((entry) => {
    let score = 0;
    const termNorm = normalize(entry.term);
    if (normQuery.includes(termNorm) || termNorm.includes(normQuery)) {
      score += 20;
    }
    for (const alias of entry.aliases) {
      const aliasNorm = normalize(alias);
      if (normQuery === aliasNorm) {
        score += 30;
      } else if (normQuery.includes(aliasNorm)) {
        score += 18;
      } else if (aliasNorm.includes(normQuery) && normQuery.length >= 3) {
        score += 10;
      }
    }
    score += tokenOverlapScore(queryTokens, entry.term);
    score += tokenOverlapScore(queryTokens, entry.aliases.join(" ")) * 0.8;
    score += tokenOverlapScore(queryTokens, entry.simpleDefinition) * 0.25;
    return { entry, score };
  })
    .filter((item) => item.score > 1.5)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.entry);
}

export function getAllGlossaryTerms(): GlossaryEntry[] {
  return GLOSSARY;
}

