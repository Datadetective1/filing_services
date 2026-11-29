import { describe, expect, it } from "vitest";
import { plansFrom } from "@/components/marketing/plan-cards";
import type { PlanOffers } from "@/lib/services/plan-offers";

const base: PlanOffers = { bundleStateCount: 6, reportFromCents: 4900, reportStateCount: 6, formationStates: [] };

describe("annual report plan card", () => {
  it("never leads with one state's total: the card serves every state", () => {
    const card = plansFrom({ ...base, reportExample: { stateName: "Pennsylvania", totalCents: 5600 } }).find((p) => p.title === "Annual report");
    expect(card?.points.join(" ")).not.toContain("Pennsylvania");
    expect(card?.points[0]).toBe("Pay once per filing");
    expect(card?.points).toHaveLength(3);
  });
});

describe("featured plan", () => {
  it("features the registered agent, sold in every state, not the bundle", () => {
    const plans = plansFrom({ ...base, raCents: 11900, bundleCents: 15900 });
    expect(plans.find((p) => p.featured)?.title).toBe("Registered agent");
    expect(plans.find((p) => p.title === "Agent + annual report")?.featured).toBeFalsy();
  });
});
