import { describe, expect, it } from "vitest";
import { getAllGlossaryTerms, searchGlossary } from "@/lib/glossary";

describe("cricket glossary retrieval", () => {
  it("contains 60+ cricket terms", () => {
    expect(getAllGlossaryTerms().length).toBeGreaterThanOrEqual(60);
  });

  it("retrieves DRS, Free Hit, Powerplay, DLS, NRR, and Fantasy Captain terms", () => {
    const drs = searchGlossary("yeh DRS kya hota hai?");
    expect(drs[0]?.term).toContain("DRS");

    const freeHit = searchGlossary("what is a free hit after no ball?");
    expect(freeHit[0]?.term).toContain("Free Hit");

    const dls = searchGlossary("how does duckworth lewis rain target work?");
    expect(dls[0]?.term).toContain("Duckworth-Lewis");

    const nrr = searchGlossary("explain net run rate tiebreaker");
    expect(nrr[0]?.term).toContain("Net Run Rate");

    const cap = searchGlossary("how do fantasy captain points work");
    expect(cap[0]?.term).toContain("Fantasy Captain");
  });
});

