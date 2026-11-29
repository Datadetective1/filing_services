import "server-only";
import { site } from "@/config/site";
import { PAID_SOURCES } from "@/lib/analytics/attribution";
import type { AnalyticsEvent } from "@/lib/analytics/events";
import { BUNDLE_STATES } from "@/lib/registered-agent/sales";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  type AcqEventRow,
  buildFunnel,
  countBySource,
  countByService,
  countByState,
  countReminderPages,
  type FunnelStage,
  type PaidOrderRow,
  type ReminderPageRow,
  type ServiceRow,
  type SourceRow,
  sourceOf,
  type SpendRow,
  spendSummary,
  type SpendSummary,
  splitTestRows,
  type StateRow,
} from "./dashboard-core";

export * from "./dashboard-core";

/**
 * Acquisition numbers for the admin dashboard, from first-party analytics events, live paid
 * orders, the attribution kept with each business and the ad spend recorded per day.
 * Aggregates only, apart from recentStarts (a masked account name so the owner can spot
 * their own tests).
 *
 * Our own testing is left out by default: events from staff accounts, from accounts at our own
 * email domain or marked as tests, and from any browser that was marked as ours or used one
 * of those accounts.
 */

const db = () => createAdminClient();
const BATCH = 1000;
const MAX_ROWS = 100_000;

/** Every event the dashboard reads. */
const EVENTS: AnalyticsEvent[] = [
  "visit_started",
  "registry_search",
  "lookup_started",
  "lookup_completed",
  "reminder_opt_in",
  "reminder_confirmed",
  "reminder_unsubscribed",
  "reminder_sent",
  "reminder_clicked",
  "state_page_viewed",
  "service_page_viewed",
  "intake_started",
  "checkout_started",
  "service_requested",
];

export interface AcquisitionSummary {
  since: string;
  funnel: FunnelStage[];
  /** Side steps, each read as a share of visits. */
  alongTheWay: { key: string; label: string; total: number }[];
  bySource: SourceRow[];
  paid: { total: number; orders: number; freeChannelCustomers: number; serviceRevenueCents: number; stripeFeeCents: number };
  spend: SpendSummary;
  reminders: { optIns: number; confirmed: number; unsubscribed: number; sent: number; clicks: number; startsFromReminder: number; paidFromReminder: number; activeSubscribers: number };
  reminderPages: ReminderPageRow[];
  byState: StateRow[];
  byService: ServiceRow[];
  tests: { included: boolean; eventsLeftOut: number; ordersLeftOut: number };
  truncated: boolean;
}

/** Stripe's standard US card pricing, as an estimate: 2.9% + $0.30 per charge. */
export const stripeFeeEstimate = (totalCents: number) => Math.round(totalCents * 0.029) + 30;

/** The domain of our own email address (support@...). Accounts there are ours. */
function ownEmailDomain(): string | null {
  const at = site.supportEmail.lastIndexOf("@");
  return at > 0 ? site.supportEmail.slice(at + 1).toLowerCase() : null;
}

/**
 * Accounts whose activity is ours: staff, anyone at our own email domain, and accounts marked
 * as tests on the dashboard. Best effort: a missing table never breaks the page.
 */
export async function testAccountIds(): Promise<{ all: Set<string>; markedByHand: Set<string> }> {
  const all = new Set<string>();
  const markedByHand = new Set<string>();
  const [staff, marked] = await Promise.all([db().from("staff_members").select("user_id"), db().from("analytics_test_accounts").select("user_id")]);
  for (const r of staff.data ?? []) all.add(String(r.user_id));
  if (!marked.error) {
    for (const r of marked.data ?? []) {
      all.add(String(r.user_id));
      markedByHand.add(String(r.user_id));
    }
  }
  const domain = ownEmailDomain();
  if (domain) {
    const { data } = await db().from("profiles").select("id").ilike("email", `%@${domain}`).limit(500);
    for (const r of data ?? []) all.add(String(r.id));
  }
  return { all, markedByHand };
}

async function loadEvents(sinceIso: string): Promise<{ rows: AcqEventRow[]; truncated: boolean }> {
  const rows: AcqEventRow[] = [];
  let truncated = false;
  for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
    const { data, error } = await db()
      .from("analytics_events")
      .select("event_name, state_code, user_id, anonymous_id, filing_type_code, properties")
      .in("event_name", EVENTS)
      .gte("created_at", sinceIso)
      .order("id", { ascending: true })
      .range(offset, offset + BATCH - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as AcqEventRow[]));
    if ((data ?? []).length < BATCH) break;
    if (offset + BATCH >= MAX_ROWS) truncated = true;
  }
  return { rows, truncated };
}

/** Recorded ad spend from the start date on. Empty (not an error) before the table exists. */
export async function loadSpend(sinceIso: string): Promise<{ rows: SpendRow[]; latestDay: string | null; available: boolean }> {
  const sinceDay = sinceIso.slice(0, 10);
  const [{ data, error }, latest] = await Promise.all([
    db().from("ad_spend_days").select("day, source, campaign, cost_cents, clicks, impressions").gte("day", sinceDay).limit(20000),
    db().from("ad_spend_days").select("day").order("day", { ascending: false }).limit(1),
  ]);
  if (error) return { rows: [], latestDay: null, available: false };
  return {
    rows: (data ?? []).map((r) => ({
      day: String(r.day),
      source: String(r.source),
      campaign: String(r.campaign ?? ""),
      costCents: Number(r.cost_cents),
      clicks: r.clicks === null ? null : Number(r.clicks),
      impressions: r.impressions === null ? null : Number(r.impressions),
    })),
    latestDay: latest.data?.[0]?.day ? String(latest.data[0].day) : null,
    available: true,
  };
}

export async function acquisitionSummary(
  sinceIso: string,
  model: "lt_source" | "ft_source" = "lt_source",
  opts: { includeTests?: boolean } = {},
): Promise<AcquisitionSummary> {
  const [{ rows: allRows, truncated }, tests, spendData] = await Promise.all([loadEvents(sinceIso), testAccountIds(), loadSpend(sinceIso)]);
  const testIds = tests.all;
  const split = splitTestRows(allRows, testIds);
  const rows = opts.includeTests ? allRows : split.kept;

  // Paid customers: live paid orders in the range, attributed through the business.
  const { data: orderData } = await db()
    .from("orders")
    .select("business_id, user_id, service_fee_cents, total_cents, businesses(state_code)")
    .in("status", ["paid", "partially_refunded"])
    .eq("payment_mode", "live")
    .gte("paid_at", sinceIso)
    .limit(20000);
  const allOrders = orderData ?? [];
  const realOrders = allOrders.filter((o) => !testIds.has(String(o.user_id)));
  const orders = opts.includeTests ? allOrders : realOrders;
  const businessIds = [...new Set(orders.map((o) => o.business_id as string))];
  const attrByBusiness = new Map<string, { ft?: { s?: string }; lt?: { s?: string } }>();
  if (businessIds.length) {
    const { data: attrs } = await db().from("business_attribution").select("business_id, attribution").in("business_id", businessIds);
    for (const a of attrs ?? []) attrByBusiness.set(a.business_id as string, a.attribution as { ft?: { s?: string }; lt?: { s?: string } });
  }
  const paidRows: PaidOrderRow[] = orders.map((o) => {
    const a = attrByBusiness.get(o.business_id as string);
    return {
      userId: String(o.user_id),
      source: (model === "ft_source" ? a?.ft?.s : a?.lt?.s) ?? "unknown",
      firstSource: a?.ft?.s ?? "unknown",
      lastSource: a?.lt?.s ?? "unknown",
      stateCode: (o.businesses as unknown as { state_code?: string } | null)?.state_code ?? null,
      serviceFeeCents: Number(o.service_fee_cents),
      totalCents: Number(o.total_cents),
    };
  });

  const spend = spendSummary(spendData.rows, spendData.latestDay, spendData.available);

  const reminders = { optIns: 0, confirmed: 0, unsubscribed: 0, sent: 0, clicks: 0, startsFromReminder: 0, paidFromReminder: 0, activeSubscribers: 0 };
  for (const r of rows) {
    if (r.event_name === "reminder_opt_in") reminders.optIns++;
    if (r.event_name === "reminder_confirmed") reminders.confirmed++;
    if (r.event_name === "reminder_unsubscribed") reminders.unsubscribed++;
    if (r.event_name === "reminder_sent") reminders.sent++;
    if (r.event_name === "reminder_clicked" && r.properties?.channel === "subscriber") reminders.clicks++;
    if (r.event_name === "intake_started" && (sourceOf(r.properties) === "reminder" || sourceOf(r.properties, "ft_source") === "reminder")) {
      reminders.startsFromReminder++;
    }
  }
  for (const p of paidRows) if (p.firstSource === "reminder" || p.lastSource === "reminder") reminders.paidFromReminder++;
  const { count: active } = await db().from("reminder_subscribers").select("id", { count: "exact", head: true }).eq("status", "confirmed");
  reminders.activeSubscribers = active ?? 0;

  const count = (name: AnalyticsEvent, pred: (r: AcqEventRow) => boolean = () => true) => rows.filter((r) => r.event_name === name && pred(r)).length;
  const alongTheWay = [
    { key: "searches", label: "Business searches", total: count("registry_search") },
    { key: "records", label: "Records viewed", total: count("lookup_completed") },
    { key: "optins", label: "Free reminder sign-ups", total: count("reminder_opt_in") },
    { key: "report_forms", label: "Annual report forms started", total: count("intake_started") },
    { key: "service_checkouts", label: "Service checkouts started", total: count("checkout_started", (r) => r.filing_type_code !== "annual_report") },
    { key: "requests", label: "Service requests sent", total: count("service_requested") },
  ];

  const customers = new Set(paidRows.map((p) => p.userId));
  const paidMediaCustomers = new Set(paidRows.filter((p) => PAID_SOURCES.has(p.firstSource) || PAID_SOURCES.has(p.lastSource)).map((p) => p.userId));

  return {
    since: sinceIso,
    funnel: buildFunnel(rows, paidRows),
    alongTheWay,
    bySource: countBySource(rows, paidRows, model, spend),
    paid: {
      total: customers.size,
      orders: paidRows.length,
      freeChannelCustomers: [...customers].filter((u) => !paidMediaCustomers.has(u)).length,
      serviceRevenueCents: paidRows.reduce((n, p) => n + p.serviceFeeCents, 0),
      stripeFeeCents: paidRows.reduce((n, p) => n + stripeFeeEstimate(p.totalCents), 0),
    },
    spend,
    reminders,
    reminderPages: countReminderPages(rows),
    byState: countByState(rows, paidRows, BUNDLE_STATES),
    byService: countByService(rows),
    tests: { included: Boolean(opts.includeTests), eventsLeftOut: allRows.length - split.kept.length, ordersLeftOut: allOrders.length - realOrders.length },
    truncated,
  };
}

export interface RecentStart {
  at: string;
  kind: "checkout" | "request";
  service: string;
  stateCode: string | null;
  source: string;
  userId: string | null;
  /** The account's email with most of the name hidden, so the owner can recognise their own tests. */
  account: string | null;
  isTest: boolean;
  markedByHand: boolean;
}

/** "su…@getfilewell.com": enough to recognise our own accounts, not enough to read a stranger's. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at < 1) return "(no email)";
  return `${email.slice(0, Math.min(2, at))}…${email.slice(at)}`;
}

/** The latest checkout starts and service requests, newest first, each marked ours or not. */
export async function recentStarts(limit = 15): Promise<RecentStart[]> {
  const [{ data }, tests] = await Promise.all([
    db()
      .from("analytics_events")
      .select("created_at, event_name, state_code, user_id, anonymous_id, filing_type_code, properties")
      .in("event_name", ["checkout_started", "service_requested"])
      .order("created_at", { ascending: false })
      .limit(limit),
    testAccountIds(),
  ]);
  const rows = data ?? [];
  const userIds = [...new Set(rows.map((r) => r.user_id).filter((u): u is string => typeof u === "string"))];
  const emails = new Map<string, string>();
  if (userIds.length) {
    const { data: profiles } = await db().from("profiles").select("id, email").in("id", userIds);
    for (const p of profiles ?? []) emails.set(String(p.id), String(p.email ?? ""));
  }
  return rows.map((r) => {
    const props = (r.properties ?? {}) as Record<string, unknown>;
    const userId = typeof r.user_id === "string" ? r.user_id : null;
    const request = r.event_name === "service_requested";
    return {
      at: String(r.created_at),
      kind: request ? "request" : "checkout",
      service: request ? String(props.service ?? r.filing_type_code ?? "request") : String(props.service_code ?? r.filing_type_code ?? "annual_report"),
      stateCode: r.state_code ?? null,
      source: sourceOf(props),
      userId,
      account: userId ? maskEmail(emails.get(userId) ?? "") : null,
      isTest: props.internal === true || (userId !== null && tests.all.has(userId)),
      markedByHand: userId !== null && tests.markedByHand.has(userId),
    };
  });
}
