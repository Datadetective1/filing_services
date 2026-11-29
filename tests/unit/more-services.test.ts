import { describe, expect, it } from "vitest";
import {
  MORE_SERVICE_SLUGS,
  MORE_SERVICES,
  moreServicePath,
  requestFeeCents,
  validateServiceRequest,
} from "@/lib/services/more-services";

const isState = (c: string) => ["PA", "TX", "CA", "DC"].includes(c);
const good = { service: "amendment", stateCode: "tx", entityType: "llc", businessName: "  Lone  Star Bakery LLC ", email: "Owner@Example.com", details: "New name" };

describe("more services catalog", () => {
  it("prices every service above what the provider charges us", () => {
    for (const slug of MORE_SERVICE_SLUGS) {
      const s = MORE_SERVICES[slug];
      expect(s.slug).toBe(slug);
      expect(s.feeCents).toBeGreaterThan(s.wholesaleCents);
      if (s.altPrice) expect(s.altPrice.feeCents).toBeGreaterThan(10000);
      expect(moreServicePath(slug)).toBe(`/business-services/${slug}`);
    }
  });

  it("never mentions a single state in its copy", () => {
    const text = JSON.stringify(MORE_SERVICES);
    expect(text).not.toMatch(/Pennsylvania|Florida|Colorado|Michigan|Montana|South Dakota/);
  });
});

describe("validateServiceRequest", () => {
  it("accepts a complete request and normalizes it", () => {
    const r = validateServiceRequest(good, isState);
    expect(r).toEqual({
      ok: true,
      value: { service: "amendment", stateCode: "TX", entityType: "llc", businessName: "Lone Star Bakery LLC", email: "owner@example.com", details: "New name", noSsn: false },
    });
  });

  it("refuses an unknown service, state or entity type", () => {
    expect(validateServiceRequest({ ...good, service: "tax-return" }, isState).ok).toBe(false);
    expect(validateServiceRequest({ ...good, stateCode: "ZZ" }, isState).ok).toBe(false);
    expect(validateServiceRequest({ ...good, entityType: "" }, isState).ok).toBe(false);
  });

  it("refuses a bad email or a missing name", () => {
    expect(validateServiceRequest({ ...good, email: "not-an-email" }, isState).ok).toBe(false);
    expect(validateServiceRequest({ ...good, businessName: "x" }, isState).ok).toBe(false);
  });

  it("doesn't ask a nonprofit formation for its type", () => {
    const r = validateServiceRequest({ ...good, service: "nonprofit-formation", entityType: undefined }, isState);
    expect(r.ok && r.value.entityType).toBe("nonprofit");
  });

  it("charges the higher EIN fee only when the owner has no SSN", () => {
    const withSsn = validateServiceRequest({ ...good, service: "ein" }, isState);
    const noSsn = validateServiceRequest({ ...good, service: "ein", noSsn: "on" }, isState);
    expect(withSsn.ok && requestFeeCents(withSsn.value)).toBe(MORE_SERVICES.ein.feeCents);
    expect(noSsn.ok && requestFeeCents(noSsn.value)).toBe(MORE_SERVICES.ein.altPrice?.feeCents);
    const amendment = validateServiceRequest({ ...good, noSsn: "on" }, isState);
    expect(amendment.ok && amendment.value.noSsn).toBe(false);
  });
});
