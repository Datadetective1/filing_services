import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Filter = [string, string, unknown];
interface Query {
  table: string;
  columns: string;
  filters: Filter[];
  single: boolean;
}
type Responder = (q: Query) => { data: unknown; error: unknown };

const responders: Record<string, Responder> = {};
const queries: Query[] = [];

function fakeQuery(table: string) {
  const q: Query = { table, columns: "", filters: [], single: false };
  queries.push(q);
  const result = () => Promise.resolve((responders[table] ?? (() => ({ data: null, error: null })))(q));
  const chain = {
    select(columns: string) {
      q.columns = columns;
      return chain;
    },
    eq: (c: string, v: unknown) => (q.filters.push(["eq", c, v]), chain),
    neq: (c: string, v: unknown) => (q.filters.push(["neq", c, v]), chain),
    gt: (c: string, v: unknown) => (q.filters.push(["gt", c, v]), chain),
    gte: (c: string, v: unknown) => (q.filters.push(["gte", c, v]), chain),
    limit: () => result(),
    maybeSingle: () => {
      q.single = true;
      return result();
    },
  };
  return chain;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: (table: string) => fakeQuery(table) }),
}));

const sendNotification = vi.fn();
vi.mock("@/lib/notifications/send", () => ({ sendNotification: (...a: unknown[]) => sendNotification(...a) }));

const loadFilingContext = vi.fn();
vi.mock("@/lib/filings/context", () => ({ loadFilingContext: (...a: unknown[]) => loadFilingContext(...a) }));

const { afterCheckoutExpired } = await import("@/lib/payments/checkout-recovery");
const { getDefaultTemplate } = await import("@/lib/email/templates");
const { renderEmail } = await import("@/lib/email/render");

const NOW = new Date("2026-12-01T08:00:00Z");

const PAYMENT = {
  id: "pay-1",
  order_id: "order-1",
  user_id: "user-1",
  status: "expired",
  purpose: "checkout",
  created_at: "2026-12-01T05:48:16Z",
};

const RA_ORDER = {
  id: "order-1",
  user_id: "user-1",
  business_id: "biz-1",
  order_type: "business_services",
  status: "expired",
  total_cents: 11900,
  payment_mode: "live",
  pricing_snapshot: { service: "registered_agent", situation: "switching", state_code: "VA", state_name: "Virginia" },
};

function setup(over: { payment?: object; order?: object | null; later?: unknown[]; recent?: unknown[]; fullName?: string | null } = {}) {
  responders.payments = (q) =>
    q.single ? { data: { ...PAYMENT, ...over.payment }, error: null } : { data: over.later ?? [], error: null };
  responders.orders = () => ({ data: over.order === null ? null : { ...RA_ORDER, ...over.order }, error: null });
  responders.notifications = () => ({ data: over.recent ?? [], error: null });
  responders.businesses = () => ({ data: { legal_name: "Acme Solutions LLC" }, error: null });
  responders.profiles = () => ({ data: { full_name: over.fullName === undefined ? "Jordan Lee" : over.fullName }, error: null });
  responders.filings = () => ({ data: { id: "filing-1" }, error: null });
}

beforeEach(() => {
  for (const k of Object.keys(responders)) delete responders[k];
  queries.length = 0;
  sendNotification.mockReset().mockResolvedValue({ status: "sent", notificationId: "n1" });
  loadFilingContext.mockReset();
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
});

afterEach(() => vi.unstubAllEnvs());

describe("afterCheckoutExpired", () => {
  it("emails a registered agent switch once, with the saved order, total and a link back to it", async () => {
    setup();
    const r = await afterCheckoutExpired("pay-1", NOW);
    expect(r).toEqual({ status: "sent" });
    expect(sendNotification).toHaveBeenCalledTimes(1);
    const arg = sendNotification.mock.calls[0][0];
    expect(arg.templateKey).toBe("checkout_expired");
    expect(arg.dedupeKey).toBe("checkout_expired:pay-1");
    expect(arg.userId).toBe("user-1");
    expect(arg.ctaPath).toBe("/dashboard/services/new?business=biz-1&service=registered_agent");
    expect(arg.suppressReason).toBeNull();
    expect(arg.vars).toMatchObject({
      greeting: "Hi Jordan,",
      company_name: "Acme Solutions LLC",
      state_name: "Virginia",
      order_name: "registered agent switch",
      amount: "$119.00",
      included_note: " Filing the change of registered agent with Virginia is included.",
    });
  });

  it("renders a short, friendly email with no state-site pointers", () => {
    const t = getDefaultTemplate("checkout_expired")!;
    expect(t.category).toBe("transactional");
    const r = renderEmail({
      subject: t.subject,
      body: t.body,
      ctaLabel: t.ctaLabel,
      ctaUrl: "https://www.getfilewell.com/r/n1",
      vars: {
        greeting: "Hi Jordan,",
        company_name: "Acme Solutions LLC",
        company_name_end: "Acme Solutions LLC.",
        state_name: "Virginia",
        order_name: "registered agent switch",
        amount: "$119.00",
        included_note: " Filing the change of registered agent with Virginia is included.",
      },
    });
    expect(r.text).toContain("order for Acme Solutions LLC. The checkout closed");
    expect(r.subject).toBe("Finishing your Virginia registered agent switch");
    expect(r.text).toContain("Hi Jordan,");
    expect(r.text).toContain("nothing was charged");
    expect(r.text).toContain("The total is $119.00. Filing the change of registered agent with Virginia is included.");
    expect(r.text).toContain("just reply to this email");
    expect(r.text.split("\n----")[0]).not.toMatch(/\.gov|secretary of state|—|--/i);
  });

  it("never doubles the period after a name that already ends in one", async () => {
    setup();
    responders.businesses = () => ({ data: { legal_name: "MYSTIC PIZZA, L.L.C." }, error: null });
    await afterCheckoutExpired("pay-1", NOW);
    expect(sendNotification.mock.calls[0][0].vars.company_name_end).toBe("MYSTIC PIZZA, L.L.C.");
    setup();
    await afterCheckoutExpired("pay-1", NOW);
    expect(sendNotification.mock.calls[1][0].vars.company_name_end).toBe("Acme Solutions LLC.");
  });

  it("says Hi without a name when the profile has none", async () => {
    setup({ fullName: null });
    await afterCheckoutExpired("pay-1", NOW);
    expect(sendNotification.mock.calls[0][0].vars.greeting).toBe("Hi,");
  });

  it("skips a customer who started another checkout after this one", async () => {
    setup({ later: [{ id: "pay-2" }] });
    expect(await afterCheckoutExpired("pay-1", NOW)).toEqual({ status: "skipped", reason: "newer checkout" });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("sends at most one a week per customer", async () => {
    setup({ recent: [{ id: "n0" }] });
    expect(await afterCheckoutExpired("pay-1", NOW)).toEqual({ status: "skipped", reason: "emailed recently" });
    const q = queries.find((x) => x.table === "notifications")!;
    expect(q.filters).toContainEqual(["eq", "template_key", "checkout_expired"]);
    expect(q.filters).toContainEqual(["gte", "created_at", "2026-11-24T08:00:00.000Z"]);
  });

  it("skips paid orders, payments that did not expire and stale checkouts", async () => {
    setup({ order: { status: "paid" } });
    expect((await afterCheckoutExpired("pay-1", NOW)).status).toBe("skipped");
    setup({ payment: { status: "succeeded" } });
    expect((await afterCheckoutExpired("pay-1", NOW)).status).toBe("skipped");
    setup({ payment: { created_at: "2026-11-27T05:00:00Z" } });
    expect(await afterCheckoutExpired("pay-1", NOW)).toEqual({ status: "skipped", reason: "stale checkout" });
    setup({ order: { order_type: "subscription_renewal" } });
    expect((await afterCheckoutExpired("pay-1", NOW)).status).toBe("skipped");
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("records test-mode checkouts in production without delivering them", async () => {
    setup({ order: { payment_mode: "test" } });
    await afterCheckoutExpired("pay-1", NOW);
    expect(sendNotification.mock.calls[0][0].suppressReason).toBe("test-mode payment (no real charge)");
  });

  it("links an annual report filing back to its checkout", async () => {
    setup({ order: { order_type: "annual_report", business_id: "biz-1", pricing_snapshot: {} } });
    loadFilingContext.mockResolvedValue({
      filing: { id: "filing-1", businessId: "biz-1" },
      vars: { company_name: "Acme LLC", state_name: "Pennsylvania", filing_title: "Annual Report" },
    });
    await afterCheckoutExpired("pay-1", NOW);
    const arg = sendNotification.mock.calls[0][0];
    expect(arg.ctaPath).toBe("/file/filing-1/checkout");
    expect(arg.filingId).toBe("filing-1");
    expect(arg.vars).toMatchObject({ order_name: "Annual Report", state_name: "Pennsylvania", included_note: "" });
  });

  it("names a new registered agent order plainly and adds no switch note", async () => {
    setup({ order: { pricing_snapshot: { service: "registered_agent", situation: "new", state_name: "Texas", state_code: "TX" } } });
    await afterCheckoutExpired("pay-1", NOW);
    expect(sendNotification.mock.calls[0][0].vars).toMatchObject({ order_name: "registered agent service", included_note: "" });
  });
});
