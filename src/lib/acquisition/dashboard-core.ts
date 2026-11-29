/**
 * The pure part of the acquisition dashboard: counting, the funnel, test filtering and ad
 * spend. No I/O, so every rule here is unit-tested.
 */

export interface AcqEventRow {
  event_name: string;
  state_code: string | null;
  user_id?: string | null;
  anonymous_id?: string | null;
  filing_type_code?: string | null;
  properties: Record<string, unknown> | null;
}

export interface PaidOrderRow {
  userId: string;
  /** Source under the chosen model (first or last touch). */
  source: string;
  firstSource: string;
  lastSource: string;
  stateCode: string | null;
  serviceFeeCents: number;
  totalCents: number;
}

export interface SpendRow {
  day: string;
  source: string;
  campaign: string;
  costCents: number;
  clicks: number | null;
  impressions: number | null;
}

export interface SpendSummary {
  /** False until the spend table exists (before its migration runs). */
  available: boolean;
  totalCents: number;
  clicks: number;
  impressions: number;
  bySource: Record<string, { costCents: number; clicks: number; impressions: number }>;
  /** The newest day with spend recorded, in any range, so a stale figure is visible. */
  latestDay: string | null;
  days: number;
}

export interface FunnelStage {
  key: string;
  label: string;
  total: number;
  hint: string;
}

export interface SourceRow {
  source: string;
  visits: number;
  searches: number;
  records: number;
  optins: number;
  orderStarts: number;
  checkouts: number;
  paid: number;
  /** Ad spend for paid sources, null for free ones. */
  spendCents: number | null;
}

export interface StateRow {
  state: string;
  /** One of the six states where Filewell files the annual report itself for $49 + state fee. */
  fortyNine: boolean;
  pageViews: number;
  searches: number;
  records: number;
  optins: number;
  orderStarts: number;
  checkouts: number;
  paid: number;
  revenueCents: number;
}

export interface ServiceRow {
  service: string;
  checkouts: number;
  requests: number;
}

export interface ReminderPageRow {
  page: string;
  optIns: number;
  confirmed: number;
}

export const sourceOf = (p: Record<string, unknown> | null | undefined, key: "lt_source" | "ft_source" = "lt_source") =>
  (typeof p?.[key] === "string" ? (p[key] as string) : "unknown") || "unknown";

/** A customer began an order: an annual report form, a service checkout, or a request for a filing. */
export function isOrderStart(r: Pick<AcqEventRow, "event_name" | "filing_type_code">): boolean {
  if (r.event_name === "intake_started" || r.event_name === "service_requested") return true;
  // Annual report checkouts follow their form (counted above), so only other services start here.
  return r.event_name === "checkout_started" && r.filing_type_code !== "annual_report";
}

/** A customer reached payment: a checkout page, or a request we answer with a payment link. */
export function isCheckoutOrRequest(r: Pick<AcqEventRow, "event_name">): boolean {
  return r.event_name === "checkout_started" || r.event_name === "service_requested";
}

/**
 * Split our own testing from real traffic. An event is ours when the browser was marked as ours,
 * the account is a test account, or the same browser was ever used by a test account or marked.
 */
export function splitTestRows<T extends AcqEventRow>(rows: T[], testUserIds: Set<string>): { kept: T[]; tests: T[] } {
  const isOurs = (r: T) => r.properties?.internal === true || (typeof r.user_id === "string" && testUserIds.has(r.user_id));
  const ourBrowsers = new Set<string>();
  for (const r of rows) if (r.anonymous_id && isOurs(r)) ourBrowsers.add(r.anonymous_id);
  const kept: T[] = [];
  const tests: T[] = [];
  for (const r of rows) (isOurs(r) || (r.anonymous_id && ourBrowsers.has(r.anonymous_id)) ? tests : kept).push(r);
  return { kept, tests };
}

/**
 * The main path, each step a subset of the one before it, so each rate is against the step
 * before: visits, then an order started, then checkout or a request sent, then paid.
 */
export function buildFunnel(rows: AcqEventRow[], paid: PaidOrderRow[]): FunnelStage[] {
  let visits = 0;
  let starts = 0;
  let checkouts = 0;
  for (const r of rows) {
    if (r.event_name === "visit_started") visits++;
    if (isOrderStart(r)) starts++;
    if (isCheckoutOrRequest(r)) checkouts++;
  }
  return [
    { key: "visits", label: "Visits", total: visits, hint: "Browser sessions on the public site" },
    { key: "starts", label: "Started an order", total: starts, hint: "Annual report forms, service checkouts and filing requests" },
    { key: "checkouts", label: "Reached payment", total: checkouts, hint: "Checkout pages opened, plus requests we answer with a payment link" },
    { key: "paid", label: "Paid customers", total: new Set(paid.map((p) => p.userId)).size, hint: "Live payments only" },
  ];
}

export function spendSummary(rows: SpendRow[], latestDay: string | null, available: boolean): SpendSummary {
  const bySource: SpendSummary["bySource"] = {};
  const days = new Set<string>();
  let totalCents = 0;
  let clicks = 0;
  let impressions = 0;
  for (const r of rows) {
    const s = (bySource[r.source] ??= { costCents: 0, clicks: 0, impressions: 0 });
    s.costCents += r.costCents;
    s.clicks += r.clicks ?? 0;
    s.impressions += r.impressions ?? 0;
    totalCents += r.costCents;
    clicks += r.clicks ?? 0;
    impressions += r.impressions ?? 0;
    days.add(r.day);
  }
  return { available, totalCents, clicks, impressions, bySource, latestDay, days: days.size };
}

/** Cost per unit in cents, or null when there is nothing to divide by. */
export function costPer(costCents: number, count: number): number | null {
  return count > 0 && costCents > 0 ? Math.round(costCents / count) : null;
}

export function countBySource(rows: AcqEventRow[], paid: PaidOrderRow[], model: "lt_source" | "ft_source", spend: SpendSummary): SourceRow[] {
  const by = new Map<string, SourceRow>();
  const get = (s: string) => {
    let row = by.get(s);
    if (!row) {
      row = { source: s, visits: 0, searches: 0, records: 0, optins: 0, orderStarts: 0, checkouts: 0, paid: 0, spendCents: null };
      by.set(s, row);
    }
    return row;
  };
  for (const r of rows) {
    const src = sourceOf(r.properties, model);
    const counted =
      r.event_name === "visit_started" ||
      r.event_name === "registry_search" ||
      r.event_name === "lookup_completed" ||
      r.event_name === "reminder_opt_in" ||
      isOrderStart(r) ||
      isCheckoutOrRequest(r);
    if (!counted) continue;
    const row = get(src);
    if (r.event_name === "visit_started") row.visits++;
    if (r.event_name === "registry_search") row.searches++;
    if (r.event_name === "lookup_completed") row.records++;
    if (r.event_name === "reminder_opt_in") row.optins++;
    if (isOrderStart(r)) row.orderStarts++;
    if (isCheckoutOrRequest(r)) row.checkouts++;
  }
  const customersBySource = new Map<string, Set<string>>();
  for (const p of paid) {
    const set = customersBySource.get(p.source) ?? new Set<string>();
    set.add(p.userId);
    customersBySource.set(p.source, set);
  }
  for (const [s, set] of customersBySource) get(s).paid = set.size;
  for (const [s, v] of Object.entries(spend.bySource)) get(s).spendCents = v.costCents;
  return [...by.values()].sort((a, b) => b.paid - a.paid || b.visits - a.visits || (b.spendCents ?? 0) - (a.spendCents ?? 0) || a.source.localeCompare(b.source));
}

/**
 * Every state with activity in the range, plus the six $49 states even when quiet, so no state
 * is shown first by default. Most active first; ties A to Z.
 */
export function countByState(rows: AcqEventRow[], paid: PaidOrderRow[], fortyNineStates: readonly string[]): StateRow[] {
  const by = new Map<string, StateRow>();
  const get = (st: string) => {
    let row = by.get(st);
    if (!row) {
      row = { state: st, fortyNine: fortyNineStates.includes(st), pageViews: 0, searches: 0, records: 0, optins: 0, orderStarts: 0, checkouts: 0, paid: 0, revenueCents: 0 };
      by.set(st, row);
    }
    return row;
  };
  for (const st of fortyNineStates) get(st);
  for (const r of rows) {
    if (!r.state_code || !/^[A-Z]{2}$/.test(r.state_code)) continue;
    const touches =
      r.event_name === "state_page_viewed" ||
      r.event_name === "service_page_viewed" ||
      r.event_name === "registry_search" ||
      r.event_name === "lookup_started" ||
      r.event_name === "lookup_completed" ||
      r.event_name === "reminder_opt_in" ||
      isOrderStart(r) ||
      isCheckoutOrRequest(r);
    if (!touches) continue;
    const row = get(r.state_code);
    if (r.event_name === "state_page_viewed" || r.event_name === "service_page_viewed") row.pageViews++;
    if (r.event_name === "registry_search" || r.event_name === "lookup_started") row.searches++;
    if (r.event_name === "lookup_completed") row.records++;
    if (r.event_name === "reminder_opt_in") row.optins++;
    if (isOrderStart(r)) row.orderStarts++;
    if (isCheckoutOrRequest(r)) row.checkouts++;
  }
  for (const p of paid) {
    if (!p.stateCode) continue;
    const row = get(p.stateCode);
    row.paid++;
    row.revenueCents += p.serviceFeeCents;
  }
  const weight = (r: StateRow) => r.paid * 1_000_000 + r.checkouts * 10_000 + r.orderStarts * 1_000 + r.pageViews + r.searches + r.records + r.optins;
  return [...by.values()].sort((a, b) => weight(b) - weight(a) || a.state.localeCompare(b.state));
}

/** Checkout starts and requests by service, most first. */
export function countByService(rows: AcqEventRow[]): ServiceRow[] {
  const by = new Map<string, ServiceRow>();
  for (const r of rows) {
    if (r.event_name !== "checkout_started" && r.event_name !== "service_requested") continue;
    const p = r.properties ?? {};
    const key =
      r.event_name === "service_requested"
        ? String(p.service ?? r.filing_type_code ?? "request")
        : String(p.service_code ?? r.filing_type_code ?? "annual_report");
    const row = by.get(key) ?? { service: key, checkouts: 0, requests: 0 };
    if (r.event_name === "service_requested") row.requests++;
    else row.checkouts++;
    by.set(key, row);
  }
  return [...by.values()].sort((a, b) => b.checkouts + b.requests - (a.checkouts + a.requests) || a.service.localeCompare(b.service));
}

/** Count reminder opt-ins and confirmations by the page recorded with each event. */
export function countReminderPages(rows: Pick<AcqEventRow, "event_name" | "properties">[]): ReminderPageRow[] {
  const byPage = new Map<string, ReminderPageRow>();
  for (const r of rows) {
    if (r.event_name !== "reminder_opt_in" && r.event_name !== "reminder_confirmed") continue;
    const page = typeof r.properties?.page === "string" && r.properties.page ? (r.properties.page as string) : "unknown";
    const row = byPage.get(page) ?? { page, optIns: 0, confirmed: 0 };
    if (r.event_name === "reminder_opt_in") row.optIns++;
    else row.confirmed++;
    byPage.set(page, row);
  }
  return [...byPage.values()].sort((a, b) => b.optIns - a.optIns || b.confirmed - a.confirmed || a.page.localeCompare(b.page));
}
