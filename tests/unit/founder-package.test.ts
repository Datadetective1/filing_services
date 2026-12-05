import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The non-US founder package: formation + first year of our agent + an EIN for an owner without
 * a US SSN, priced so the three service lines make the package price, LLCs only, in its own
 * states only, and never priced from any EIN row but its own variant.
 */

vi.mock("server-only", () => ({}));
const prices: unknown[] = [];
vi.mock("@/lib/filings/rules-db", () => ({ listActivePricesAdmin: async () => prices }));

const { formationQuote, QuoteError } = await import("@/lib/services/quote");
const { economicsFromLines } = await import("@/lib/services/economics");
const { WHOLESALE } = await import("@/lib/services/catalog");
const { validateFormationInput, previewFormation, founderPackageOffers } = await import("@/lib/services/formation");
const { providerEntrySheet } = await import("@/lib/registered-agent/manual-provider");
const { founderPackageStartPath, isFounderPackageState } = await import("@/lib/services/founder-package");

const p = (id: string, cents: number) => ({ id, serviceFeeCents: cents, approved: true });
const row = (filingTypeCode: string, cents: number, variant = "standard") => ({
  id: `${filingTypeCode}-${variant}`,
  filingTypeCode,
  stateCode: null,
  entityType: filingTypeCode === "ein_assistance" ? "llc" : null,
  serviceFeeCents: cents,
  approved: true,
  active: true,
  variant,
});

beforeEach(() => {
  prices.length = 0;
  vi.stubEnv("FORMATION_SALES_ALL", "true");
  vi.stubEnv("RA_SALES_ALL", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("founder package quote", () => {
  it("adds up to $299 plus the state fee, with nothing marked optional", () => {
    const q = formationQuote({
      stateName: "Wyoming",
      formationPrice: p("f", 9900),
      formationGovernmentFeeCents: 10000,
      registeredAgentAddOn: p("ra", 11900),
      founderPackageEin: p("ein", 8100),
    });
    expect(q.serviceFeeCents).toBe(29900);
    expect(q.dueTodayCents).toBe(39900);
    expect(q.lines.some((l) => l.addOn)).toBe(false);
    expect(q.lines.map((l) => l.description).join(" ")).not.toMatch(/optional/);
    expect(q.lines.at(-1)).toMatchObject({ serviceCode: "ein_assistance", billing: "one_time", amountCents: 8100 });
    expect(q.renewal?.amountCents).toBe(11900);
    expect(q.disclosures.join(" ")).toMatch(/few weeks/);
  });

  it("refuses an EIN without the agent", () => {
    expect(() => formationQuote({ stateName: "Wyoming", formationPrice: p("f", 9900), formationGovernmentFeeCents: 10000, founderPackageEin: p("ein", 8100) })).toThrow(QuoteError);
  });

  it("counts the provider's no-SSN EIN rate as the cost", () => {
    const q = formationQuote({ stateName: "Wyoming", formationPrice: p("f", 9900), formationGovernmentFeeCents: 10000, registeredAgentAddOn: p("ra", 11900), founderPackageEin: p("ein", 8100) });
    const ein = economicsFromLines(q.lines, { einWithoutSsn: true }).find((e) => e.serviceCode === "ein_assistance");
    expect(ein?.wholesaleCostCents).toBe(WHOLESALE.einWithoutSsn);
  });
});

describe("founder package order details", () => {
  const good = {
    stateCode: "wy",
    entityType: "llc",
    businessName: "Orbit Labs LLC",
    principalAddress: "12 Rue de Rivoli, 75001 Paris, France",
    owners: "Ana Diallo, 12 Rue de Rivoli, Paris, France",
    contactName: "Ana Diallo",
    contactPhone: "+33 1 23 45 67 89",
    acceptedTerms: "on",
    package: "founder",
  };

  it("always includes our agent and takes an address and phone outside the US", () => {
    const r = validateFormationInput(good);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ founderPackage: true, addRegisteredAgent: true, agentName: null });
  });

  it("is for LLCs only", () => {
    expect(validateFormationInput({ ...good, entityType: "corporation" })).toEqual({ ok: false, error: "The founder package is for LLCs." });
  });

  it("shows the operator the EIN to order with the formation", () => {
    const sheet = providerEntrySheet({
      kind: "formation",
      legalName: "Orbit Labs LLC",
      stateName: "Wyoming",
      entityTypeLabel: "LLC",
      entityNumber: null,
      contactName: "Ana Diallo",
      contactPhone: "+33 1 23 45 67 89",
      contactAddress: "12 Rue de Rivoli, Paris",
      currentAgentName: null,
      details: { principal_address: "12 Rue de Rivoli", owners: "Ana Diallo", ein: "Order an EIN: responsible owner has no US SSN or ITIN" },
    });
    expect(sheet.rows.find((r) => r.label === "EIN")?.value).toMatch(/no US SSN/);
  });
});

describe("founder package availability", () => {
  it("is offered only with its own EIN price, in its own states, for LLCs", async () => {
    prices.push(row("formation", 9900), row("registered_agent", 11900));
    expect((await previewFormation({ stateCode: "WY", entityType: "llc" }))?.packageQuote).toBeNull();

    // A standard EIN price never stands in for the package's.
    prices.push(row("ein_assistance", 14900));
    expect((await previewFormation({ stateCode: "WY", entityType: "llc" }))?.packageQuote).toBeNull();

    prices.push(row("ein_assistance", 8100, "founder_package"));
    expect((await previewFormation({ stateCode: "WY", entityType: "llc" }))?.packageQuote?.serviceFeeCents).toBe(29900);
    expect((await previewFormation({ stateCode: "TX", entityType: "llc" }))?.packageQuote).toBeNull();
    expect((await previewFormation({ stateCode: "WY", entityType: "corporation" }))?.packageQuote).toBeNull();
  });

  it("lists each open state's total, and drops a state whose formation is closed", async () => {
    prices.push(row("formation", 9900), row("registered_agent", 11900), row("ein_assistance", 8100, "founder_package"));
    const all = await founderPackageOffers();
    expect(all.map((o) => o.code)).toEqual(["MT", "NM", "WY"]);
    expect(all.every((o) => o.packageCents === 29900 && o.totalCents === 29900 + o.stateFeeCents && o.renewalCents === 11900)).toBe(true);

    vi.stubEnv("FORMATION_SALES_ALL", "");
    vi.stubEnv("FORMATION_SALES_WY", "true");
    expect((await founderPackageOffers()).map((o) => o.code)).toEqual(["WY"]);
  });

  it("starts at the formation page with the package on", () => {
    expect(founderPackageStartPath("wy")).toBe("/dashboard/services/formation?state=WY&type=llc&package=founder");
    expect(isFounderPackageState("nm")).toBe(true);
    expect(isFounderPackageState("TX")).toBe(false);
  });
});
