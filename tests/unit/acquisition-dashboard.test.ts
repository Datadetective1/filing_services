import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  type AcqEventRow,
  buildFunnel,
  costPer,
  countBySource,
  countByService,
  countByState,
  isOrderStart,
  type PaidOrderRow,
  spendSummary,
  splitTestRows,
} from "@/lib/acquisition/dashboard-core";

const ev = (event_name: string, o: Partial<AcqEventRow> & { src?: string } = {}): AcqEventRow => ({
  event_name,
  state_code: o.state_code ?? null,
  user_id: o.user_id ?? null,
  anonymous_id: o.anonymous_id ?? null,
  filing_type_code: o.filing_type_code ?? null,
  properties: { lt_source: o.src ?? "direct", ft_source: o.src ?? "direct", ...(o.properties ?? {}) },
});

const paid = (userId: string, o: Partial<PaidOrderRow> = {}): PaidOrderRow => ({
  userId,
  source: "google",
  firstSource: "google",
  lastSource: "google",
  stateCode: "TX",
  serviceFeeCents: 11900,
  totalCents: 11900,
  ...o,
});

const SIX = ["PA", "CO", "FL", "SD", "MT", "MI"] as const;

describe("acquisition funnel", () => {
  it("each step is part of the one before it, so no rate can go over 100%", () => {
    const rows = [
      ...Array.from({ length: 10 }, () => ev("visit_started")),
      ev("reminder_opt_in"),
      ev("reminder_opt_in"),
      ev("registry_search"),
      ev("intake_started", { filing_type_code: "annual_report" }),
      ev("checkout_started", { filing_type_code: "annual_report" }),
      ev("checkout_started", { filing_type_code: "registered_agent" }),
      ev("service_requested", { filing_type_code: "amendment" }),
    ];
    const f = buildFunnel(rows, [paid("u1")]);
    expect(f.map((s) => [s.key, s.total])).toEqual([
      ["visits", 10],
      ["starts", 3],
      ["checkouts", 3],
      ["paid", 1],
    ]);
    for (let i = 1; i < f.length; i++) expect(f[i].total).toBeLessThanOrEqual(f[i - 1].total);
  });

  it("reminder sign-ups and searches are not funnel steps", () => {
    const f = buildFunnel([ev("visit_started"), ev("reminder_opt_in"), ev("reminder_opt_in"), ev("registry_search")], []);
    expect(f.find((s) => s.key === "starts")?.total).toBe(0);
  });

  it("an annual report checkout isn't counted twice as a start (its form already was)", () => {
    expect(isOrderStart({ event_name: "checkout_started", filing_type_code: "annual_report" })).toBe(false);
    expect(isOrderStart({ event_name: "checkout_started", filing_type_code: "formation" })).toBe(true);
    expect(isOrderStart({ event_name: "service_requested", filing_type_code: "ein" })).toBe(true);
  });

  it("counts a customer once however many orders they paid for", () => {
    expect(buildFunnel([], [paid("u1"), paid("u1"), paid("u2")]).at(-1)?.total).toBe(2);
  });
});

describe("our own tests are left out", () => {
  it("drops events from test accounts, marked browsers, and any browser a test account used", () => {
    const rows = [
      ev("visit_started", { anonymous_id: "browser-ours-1", user_id: "staff-1" }),
      ev("visit_started", { anonymous_id: "browser-ours-1" }), // same browser, signed out
      ev("checkout_started", { user_id: "staff-1", filing_type_code: "formation" }),
      ev("visit_started", { anonymous_id: "browser-flag-1", properties: { internal: true } }),
      ev("visit_started", { anonymous_id: "browser-flag-1" }),
      ev("visit_started", { anonymous_id: "browser-real-1" }),
      ev("checkout_started", { user_id: "customer-1", filing_type_code: "formation" }),
    ];
    const { kept, tests } = splitTestRows(rows, new Set(["staff-1"]));
    expect(tests).toHaveLength(5);
    expect(kept.map((r) => r.anonymous_id ?? r.user_id)).toEqual(["browser-real-1", "customer-1"]);
  });
});

describe("by state", () => {
  it("shows the six $49 states even when quiet, plus every state with activity, busiest first", () => {
    const rows = [
      ev("service_requested", { state_code: "TX", filing_type_code: "amendment" }),
      ev("state_page_viewed", { state_code: "WA" }),
      ev("checkout_started", { state_code: "WY", filing_type_code: "formation" }),
      ev("visit_started"), // no state: not a row
    ];
    const states = countByState(rows, [paid("u1", { stateCode: "NY" })], SIX);
    const codes = states.map((s) => s.state);
    expect(codes[0]).toBe("NY"); // paid first
    expect(codes.slice(1, 3).sort()).toEqual(["TX", "WY"]);
    for (const st of SIX) expect(codes).toContain(st);
    expect(codes).toContain("WA");
    expect(states.find((s) => s.state === "TX")).toMatchObject({ orderStarts: 1, checkouts: 1, fortyNine: false });
    expect(states.find((s) => s.state === "PA")?.fortyNine).toBe(true);
  });

  it("never puts Pennsylvania first just because it is Pennsylvania", () => {
    const states = countByState([ev("service_requested", { state_code: "OH" })], [], SIX);
    expect(states[0].state).toBe("OH");
    // The quiet $49 states follow in A to Z order.
    expect(states.slice(1).map((s) => s.state)).toEqual(["CO", "FL", "MI", "MT", "PA", "SD"]);
  });
});

describe("ad spend", () => {
  const spend = spendSummary(
    [
      { day: "2026-11-20", source: "google_ads", campaign: "", costCents: 500, clicks: 3, impressions: 20 },
      { day: "2026-11-21", source: "google_ads", campaign: "", costCents: 487, clicks: 2, impressions: null },
    ],
    "2026-11-21",
    true,
  );

  it("adds up cost, clicks and impressions and counts days", () => {
    expect(spend).toMatchObject({ totalCents: 987, clicks: 5, impressions: 20, days: 2, latestDay: "2026-11-21" });
  });

  it("puts spend on the paid source's row and leaves free sources free", () => {
    const rows = [ev("visit_started", { src: "google_ads" }), ev("visit_started", { src: "google_ads" }), ev("visit_started", { src: "google" })];
    const bySource = countBySource(rows, [], "lt_source", spend);
    expect(bySource.find((r) => r.source === "google_ads")).toMatchObject({ visits: 2, spendCents: 987 });
    expect(bySource.find((r) => r.source === "google")?.spendCents).toBeNull();
    expect(costPer(987, 2)).toBe(494);
    expect(costPer(987, 0)).toBeNull();
  });

  it("shows a paid source with spend even before it brought a visit", () => {
    expect(countBySource([], [], "lt_source", spend).map((r) => r.source)).toEqual(["google_ads"]);
  });
});

describe("by service", () => {
  it("counts checkouts and request-based filings by service", () => {
    const rows = [
      ev("checkout_started", { filing_type_code: "registered_agent", properties: { service_code: "registered_agent" } }),
      ev("service_requested", { filing_type_code: "apostille", properties: { service: "apostille" } }),
      ev("service_requested", { filing_type_code: "apostille", properties: { service: "apostille" } }),
    ];
    expect(countByService(rows)).toEqual([
      { service: "apostille", checkouts: 0, requests: 2 },
      { service: "registered_agent", checkouts: 1, requests: 0 },
    ]);
  });
});

describe("wiring", () => {
  it("a sent service request is recorded for the dashboard", () => {
    const src = readFileSync("src/components/marketing/service-request-action.ts", "utf8");
    expect(src).toContain('trackServer("service_requested"');
  });

  it("the header no longer claims there are no ads", () => {
    const src = readFileSync("src/app/admin/acquisition/page.tsx", "utf8");
    expect(src).not.toMatch(/no ads/i);
    expect(src).not.toMatch(/Pennsylvania takes live orders/);
  });

  it("a marked browser's events carry the internal flag", () => {
    const src = readFileSync("src/lib/analytics/server.ts", "utf8");
    expect(src).toContain("isInternalBrowser()");
  });
});
