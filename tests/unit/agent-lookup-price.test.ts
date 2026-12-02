import { describe, expect, it } from "vitest";
import { agentLookupPriceLines } from "@/lib/registered-agent/lookup-price";
import { changeOfAgentFeeCents } from "@/lib/registered-agent/jurisdictions";

const FL = { llc: 2500, corporation: 3500 };

describe("agentLookupPriceLines", () => {
  it("shows the yearly price before a state is picked", () => {
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: null, fees: null, entityType: null })).toEqual([
      "Registered agent: $119 a year, the same price at renewal.",
    ]);
  });

  it("names both fees when they differ and no entity type is picked yet", () => {
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: "Florida", fees: FL, entityType: null })[1]).toBe(
      "We file the change of agent with Florida for you. Florida's fee is $25 for an LLC or $35 for a corporation, added at checkout.",
    );
  });

  it("names the one fee for the picked entity type", () => {
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: "Florida", fees: FL, entityType: "corporation" })[1]).toBe(
      "We file the change of agent with Florida for you. Florida's fee is $35, added at checkout.",
    );
  });

  it("says plainly when the state charges nothing", () => {
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: "Virginia", fees: { llc: 0, corporation: 0 }, entityType: null })[1]).toBe(
      "We file the change of agent with Virginia for you. Virginia charges no fee for it.",
    );
  });

  it("never states a fee it does not know", () => {
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: "Puerto Rico", fees: { llc: null, corporation: 6000 }, entityType: null })[1]).toBe(
      "We file the change of agent with Puerto Rico for you. Puerto Rico's fee, if any, is shown before you pay.",
    );
    expect(agentLookupPriceLines({ priceCents: 11900, stateName: "Florida", fees: FL, entityType: "lp" })[1]).toContain("shown before you pay");
  });

  it("matches the fees the order itself charges", () => {
    expect(changeOfAgentFeeCents("FL", "llc")).toBe(2500);
    expect(changeOfAgentFeeCents("VA", "llc")).toBe(0);
  });

  it("never calls a state fee included", () => {
    for (const fees of [FL, { llc: 0, corporation: 0 }, null]) {
      const text = agentLookupPriceLines({ priceCents: 11900, stateName: "Florida", fees, entityType: null }).join(" ");
      expect(text).not.toMatch(/included|free|—|--/i);
    }
  });
});
