import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { firstParam, formatDate, formatDateTime, humanize, isoDaysAgo, money } from "@/components/admin/format";
import { ConsoleHeader, KeyValues, Panel, Stat, StatStrip } from "@/components/admin/layout-bits";
import { Table, TableScroll, TD, TH, THead, TR } from "@/components/admin/table";
import { cn } from "@/components/ui/cn";
import { isIndexable, site } from "@/config/site";
import { acquisitionSummary, costPer, recentStarts } from "@/lib/acquisition/dashboard";
import { founderActivity } from "@/lib/acquisition/founder";
import { listPartners } from "@/lib/acquisition/partners";
import { isInternalBrowser } from "@/lib/analytics/internal-server";
import { requireStaff } from "@/lib/auth/session";
import { EXPANSION_STATES, LIVE_STATES, stateLookupEnabled, stateSalesEnabled } from "@/lib/compliance/launch";
import { openQuestionsFor } from "@/lib/compliance/open-questions";
import { getJurisdiction } from "@/lib/compliance/registry";
import { getEmailReadiness } from "@/lib/email/provider";
import { BUNDLE_STATES } from "@/lib/registered-agent/sales";
import { isServiceCode, SERVICES } from "@/lib/services/catalog";
import { isMoreServiceSlug, MORE_SERVICES } from "@/lib/services/more-services";
import { markThisBrowserAction, recordAdSpendAction, setTestAccountAction } from "./tracking-actions";

export const metadata: Metadata = { title: "Acquisition" };
export const dynamic = "force-dynamic";

const RANGES = [
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "90", label: "90 days", days: 90 },
  { key: "all", label: "All time", days: 3650 },
] as const;

function pct(n: number, d: number): string {
  if (!d) return "n/a";
  const v = (n / d) * 100;
  return `${v >= 10 || v === 0 ? v.toFixed(0) : v.toFixed(1)}%`;
}

const SOURCE_LABEL: Record<string, string> = {
  google: "Google search",
  google_ads: "Google Ads",
  bing: "Bing search",
  accountant_referral: "Partner link",
  manual_outreach: "Manual outreach",
  future_postcard: "Postcard",
  referral: "Other websites",
  reminder: "Reminder emails",
  direct: "Direct (typed in or bookmarked)",
  unknown: "Unknown (before tracking)",
};

function serviceName(code: string): string {
  if (isServiceCode(code)) return SERVICES[code].name;
  if (isMoreServiceSlug(code)) return MORE_SERVICES[code].name;
  return humanize(code);
}

const pill = (active: boolean) => cn("rounded-full border px-3 py-1", active ? "border-fg bg-fg text-bg" : "border-border text-muted hover:text-fg");
const input = "rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2 text-sm text-fg";

/**
 * Acquisition: visits through paid customers, by source, state and service, with what ads cost.
 * Our own test traffic is left out unless asked for. Aggregates only, apart from the masked
 * account on recent checkouts (so the owner can spot their own tests).
 */
export default async function AcquisitionPage(props: PageProps<"/admin/acquisition">) {
  const staff = await requireStaff();
  const sp = await props.searchParams;
  const range = RANGES.find((r) => r.key === firstParam(sp.range)) ?? RANGES[1];
  const model = firstParam(sp.model) === "first" ? "ft_source" : "lt_source";
  const includeTests = firstParam(sp.tests) === "include";
  const since = isoDaysAgo(range.days);
  const [summary, activity, partners, recent, ourBrowser] = await Promise.all([
    acquisitionSummary(since, model, { includeTests }),
    founderActivity(isoDaysAgo(7)),
    listPartners(),
    recentStarts(15),
    isInternalBrowser(),
  ]);
  const stage = (key: string) => summary.funnel.find((s) => s.key === key)?.total ?? 0;
  const visits = stage("visits");
  const contribution = summary.paid.serviceRevenueCents - summary.paid.stripeFeeCents;
  const email = getEmailReadiness();
  const referred = partners.reduce((n, p) => n + p.referredCustomers, 0);
  const isAdmin = staff.role === "admin";

  const ads = summary.spend.bySource.google_ads ?? { costCents: 0, clicks: 0, impressions: 0 };
  const adRow = summary.bySource.find((s) => s.source === "google_ads");
  const adVisits = adRow?.visits ?? 0;
  const perAdVisit = costPer(ads.costCents, adVisits);
  const perAdCustomer = costPer(ads.costCents, adRow?.paid ?? 0);

  const href = (o: { range?: string; model?: string; tests?: string }) => {
    const tests = o.tests ?? (includeTests ? "include" : "hide");
    return `/admin/acquisition?range=${o.range ?? range.key}&model=${o.model ?? (model === "ft_source" ? "first" : "last")}${tests === "include" ? "&tests=include" : ""}`;
  };

  const spendHint = !summary.spend.available
    ? "Not recorded yet"
    : summary.spend.latestDay
      ? `Google Ads, recorded through ${formatDate(summary.spend.latestDay)}`
      : "Nothing recorded yet. Add it below.";

  return (
    <div className="grid gap-6">
      <ConsoleHeader
        title="Acquisition"
        description="Where visitors come from, how far they get, and what ads cost. Use it to see which channel actually brings customers. Our own test visits and orders are left out."
        actions={
          <>
            <Link className="text-sm font-medium text-fg underline underline-offset-4" href="/admin/acquisition/prospects">
              Founder research list
            </Link>
            <Link className="text-sm font-medium text-fg underline underline-offset-4" href="/admin/acquisition/partners">
              Referral partners
            </Link>
            <Link className="text-sm font-medium text-fg underline underline-offset-4" href="/admin/acquisition/october">
              Deadline cohorts
            </Link>
            <Link className="text-sm font-medium text-fg underline underline-offset-4" href="/admin/analytics">
              Detailed funnel
            </Link>
            <a className="text-sm font-medium text-fg underline underline-offset-4" href="/admin/acquisition/google-ads-conversions">
              Google Ads conversions (CSV)
            </a>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {RANGES.map((r) => (
          <Link key={r.key} href={href({ range: r.key })} aria-current={r.key === range.key ? "page" : undefined} className={pill(r.key === range.key)}>
            {r.label}
          </Link>
        ))}
        <span className="mx-2 text-subtle">|</span>
        {(["last", "first"] as const).map((m) => (
          <Link
            key={m}
            href={href({ model: m })}
            aria-current={(m === "first") === (model === "ft_source") ? "page" : undefined}
            className={pill((m === "first") === (model === "ft_source"))}
          >
            {m === "first" ? "First touch" : "Last touch"}
          </Link>
        ))}
        <span className="mx-2 text-subtle">|</span>
        <Link href={href({ tests: "hide" })} aria-current={!includeTests ? "page" : undefined} className={pill(!includeTests)}>
          Real visitors only
        </Link>
        <Link href={href({ tests: "include" })} aria-current={includeTests ? "page" : undefined} className={pill(includeTests)}>
          Include our tests
        </Link>
      </div>
      <p className="-mt-3 text-sm text-muted">
        {includeTests
          ? "Showing everything, our own testing included."
          : `Left out as our own testing: ${summary.tests.eventsLeftOut} events and ${summary.tests.ordersLeftOut} paid orders in this range.`}
      </p>

      <StatStrip cols={4}>
        <Stat label="Visits" value={visits} hint="Browser sessions on the public site" />
        <Stat label="Started an order" value={stage("starts")} hint={`${pct(stage("starts"), visits)} of visits`} />
        <Stat label="Reached payment" value={stage("checkouts")} hint="Checkouts opened and requests sent" />
        <Stat label="Paid customers" value={summary.paid.total} hint={`${summary.paid.orders} live orders`} tone={summary.paid.total ? "success" : "neutral"} />
        <Stat label="Ad spend" value={money(summary.spend.totalCents)} hint={spendHint} />
        <Stat
          label="Cost per ad visit"
          value={perAdVisit === null ? "n/a" : money(perAdVisit)}
          hint={`${adVisits} visits from Google Ads${perAdCustomer !== null ? ` · ${money(perAdCustomer)} per paying customer` : ""}`}
        />
        <Stat label="Service-fee revenue" value={money(summary.paid.serviceRevenueCents)} hint={`${money(contribution)} after est. Stripe fees`} />
        <Stat label="Customers from free channels" value={summary.paid.freeChannelCustomers} hint="Search, partners, referrals, reminders: no ad cost" />
      </StatStrip>

      <Panel title="Funnel" description="The main path. Each step is part of the one before it, so each rate is against the step above.">
        <ol className="grid gap-2">
          {summary.funnel.map((s, i) => {
            const prev = i > 0 ? summary.funnel[i - 1].total : null;
            const width = visits ? Math.min(100, Math.max(2, Math.round((s.total / visits) * 100))) : 0;
            return (
              <li key={s.key} className="grid grid-cols-[minmax(8rem,12rem)_1fr_7rem] items-center gap-3 text-sm">
                <span className="text-fg">
                  {s.label}
                  <span className="block text-xs text-muted">{s.hint}</span>
                </span>
                <span className="h-3 rounded-full bg-surface-2">
                  <span className={cn("block h-3 rounded-full", s.key === "paid" ? "bg-fg" : "bg-accent")} style={{ width: `${width}%` }} />
                </span>
                <span className="tnum text-right text-muted">
                  {s.total}
                  {prev !== null ? ` · ${pct(s.total, prev)}` : ""}
                </span>
              </li>
            );
          })}
        </ol>
        <h3 className="mt-6 text-sm font-semibold text-fg">Along the way</h3>
        <p className="text-xs text-muted">Other things visitors did. They aren&apos;t steps of the path above, so each is shown as a share of visits.</p>
        <KeyValues className="mt-2" items={summary.alongTheWay.map((a) => ({ term: a.label, value: `${a.total} · ${pct(a.total, visits)} of visits` }))} />
      </Panel>

      <Panel
        title={`By source (${model === "ft_source" ? "first touch" : "last touch"})`}
        description="Where each visitor came from: search engines, ads, partner links, other websites, reminder emails. Direct means no link was followed (typed in, bookmarked, some apps, and some bots)."
        bodyClassName="p-0"
      >
        <TableScroll variant="inset">
          <Table>
            <THead>
              <tr>
                <TH>Source</TH>
                <TH className="text-right">Visits</TH>
                <TH className="text-right">Searches</TH>
                <TH className="text-right">Records viewed</TH>
                <TH className="text-right">Reminder sign-ups</TH>
                <TH className="text-right">Started an order</TH>
                <TH className="text-right">Reached payment</TH>
                <TH className="text-right">Paid</TH>
                <TH className="text-right">Ad spend</TH>
                <TH className="text-right">Cost per visit</TH>
                <TH className="text-right">Visit to paid</TH>
              </tr>
            </THead>
            <tbody>
              {summary.bySource.length === 0 ? (
                <TR>
                  <TD colSpan={11} className="text-muted">
                    No visits recorded in this period yet.
                  </TD>
                </TR>
              ) : (
                summary.bySource.map((r) => {
                  const cpv = r.spendCents === null ? null : costPer(r.spendCents, r.visits);
                  return (
                    <TR key={r.source}>
                      <TD className="font-medium text-fg">{SOURCE_LABEL[r.source] ?? humanize(r.source)}</TD>
                      <TD className="tnum text-right">{r.visits}</TD>
                      <TD className="tnum text-right">{r.searches}</TD>
                      <TD className="tnum text-right">{r.records}</TD>
                      <TD className="tnum text-right">{r.optins}</TD>
                      <TD className="tnum text-right">{r.orderStarts}</TD>
                      <TD className="tnum text-right">{r.checkouts}</TD>
                      <TD className="tnum text-right font-semibold">{r.paid}</TD>
                      <TD className="tnum text-right">{r.spendCents === null ? "Free" : money(r.spendCents)}</TD>
                      <TD className="tnum text-right">{r.spendCents === null ? "" : cpv === null ? "n/a" : money(cpv)}</TD>
                      <TD className="tnum text-right">{pct(r.paid, r.visits)}</TD>
                    </TR>
                  );
                })
              )}
            </tbody>
          </Table>
        </TableScroll>
      </Panel>

      <Panel
        title="By state"
        description={`Every state with activity in this range, most active first. Registered agent, formation and filing requests are sold nationwide. The six $49 states (${[...BUNDLE_STATES].sort().join(", ")}) also get the $49 annual report and always show here; other states get the $99 annual report.`}
        bodyClassName="p-0"
      >
        <TableScroll variant="inset">
          <Table>
            <THead>
              <tr>
                <TH>State</TH>
                <TH className="text-right">Page views</TH>
                <TH className="text-right">Searches</TH>
                <TH className="text-right">Records viewed</TH>
                <TH className="text-right">Reminder sign-ups</TH>
                <TH className="text-right">Started an order</TH>
                <TH className="text-right">Reached payment</TH>
                <TH className="text-right">Paid</TH>
                <TH className="text-right">Service revenue</TH>
              </tr>
            </THead>
            <tbody>
              {summary.byState.map((r) => (
                <TR key={r.state}>
                  <TD className="font-medium text-fg">
                    {getJurisdiction(r.state)?.name ?? r.state}
                    {r.fortyNine ? <span className="block text-xs text-muted">$49 annual report state</span> : null}
                  </TD>
                  <TD className="tnum text-right">{r.pageViews}</TD>
                  <TD className="tnum text-right">{r.searches}</TD>
                  <TD className="tnum text-right">{r.records}</TD>
                  <TD className="tnum text-right">{r.optins}</TD>
                  <TD className="tnum text-right">{r.orderStarts}</TD>
                  <TD className="tnum text-right">{r.checkouts}</TD>
                  <TD className="tnum text-right font-semibold">{r.paid}</TD>
                  <TD className="tnum text-right">{money(r.revenueCents)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </TableScroll>
      </Panel>

      <Panel title="By service" description="Checkouts opened and requests sent for each service, in this range." bodyClassName="p-0">
        <TableScroll>
          <Table>
            <THead>
              <tr>
                <TH>Service</TH>
                <TH className="text-right">Checkouts opened</TH>
                <TH className="text-right">Requests sent</TH>
              </tr>
            </THead>
            <tbody>
              {summary.byService.length ? (
                summary.byService.map((r) => (
                  <TR key={r.service}>
                    <TD className="font-medium text-fg">{serviceName(r.service)}</TD>
                    <TD className="tnum text-right">{r.checkouts}</TD>
                    <TD className="tnum text-right">{r.requests}</TD>
                  </TR>
                ))
              ) : (
                <TR>
                  <TD colSpan={3} className="text-muted">
                    No checkouts or requests in this range yet.
                  </TD>
                </TR>
              )}
            </tbody>
          </Table>
        </TableScroll>
      </Panel>

      <Panel
        title="Latest checkouts and requests"
        description="The newest 15, real or not. If one was you testing, mark it as our test and everything that account did leaves the numbers above."
        bodyClassName="p-0"
      >
        <TableScroll>
          <Table>
            <THead>
              <tr>
                <TH>When</TH>
                <TH>What</TH>
                <TH>State</TH>
                <TH>Source</TH>
                <TH>Account</TH>
                <TH>Counted as</TH>
                {isAdmin ? <TH className="text-right">Change</TH> : null}
              </tr>
            </THead>
            <tbody>
              {recent.length ? (
                recent.map((r, i) => (
                  <TR key={`${r.at}-${i}`}>
                    <TD className="whitespace-nowrap">{formatDateTime(r.at)}</TD>
                    <TD>
                      {serviceName(r.service)}
                      <span className="block text-xs text-muted">{r.kind === "request" ? "Request sent" : "Checkout opened"}</span>
                    </TD>
                    <TD>{r.stateCode ?? ""}</TD>
                    <TD>{SOURCE_LABEL[r.source] ?? humanize(r.source)}</TD>
                    <TD>{r.account ?? "No account"}</TD>
                    <TD className={r.isTest ? "text-muted" : "font-medium text-fg"}>{r.isTest ? "Our test" : "Customer"}</TD>
                    {isAdmin ? (
                      <TD className="text-right">
                        {r.userId && (!r.isTest || r.markedByHand) ? (
                          <ActionForm action={setTestAccountAction} submitLabel={r.isTest ? "Count as customer" : "Mark as our test"} resetOnSuccess={false}>
                            <input type="hidden" name="userId" value={r.userId} />
                            <input type="hidden" name="test" value={r.isTest ? "no" : "yes"} />
                          </ActionForm>
                        ) : r.isTest ? (
                          <span className="text-xs text-muted">Ours (our own account or browser)</span>
                        ) : null}
                      </TD>
                    ) : null}
                  </TR>
                ))
              ) : (
                <TR>
                  <TD colSpan={isAdmin ? 7 : 6} className="text-muted">
                    No checkouts or requests yet.
                  </TD>
                </TR>
              )}
            </tbody>
          </Table>
        </TableScroll>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        {isAdmin ? (
          <Panel title="Record Google Ads spend" description="One day at a time, from the Google Ads report for that day. Saving a day again replaces it.">
            <ActionForm action={recordAdSpendAction} submitLabel="Save spend" variant="primary">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs text-muted">
                  Day
                  <input name="day" type="date" required className={input} />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  Cost in dollars
                  <input name="cost" inputMode="decimal" required placeholder="4.87" className={input} />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  Clicks (optional)
                  <input name="clicks" inputMode="numeric" className={input} />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  Impressions (optional)
                  <input name="impressions" inputMode="numeric" className={input} />
                </label>
                <input type="hidden" name="source" value="google_ads" />
              </div>
            </ActionForm>
            <p className="mt-3 text-xs text-muted">
              In this range: {money(ads.costCents)} over {summary.spend.days} days, {ads.clicks} clicks, {ads.impressions} impressions.
            </p>
          </Panel>
        ) : null}
        <Panel title="This browser" description="Mark each phone and computer you test the site from as ours, so your own visits and orders never count as customers.">
          <p className="mb-3 text-sm text-fg">{ourBrowser ? "This browser is marked as ours." : "This browser is not marked yet."}</p>
          <ActionForm action={markThisBrowserAction} submitLabel={ourBrowser ? "Count this browser as a visitor" : "Mark this browser as ours"} resetOnSuccess={false}>
            <input type="hidden" name="on" value={ourBrowser ? "no" : "yes"} />
          </ActionForm>
        </Panel>
      </div>

      <Panel
        title="Reminder sign-ups by page"
        description="Where each free reminder sign-up was made, in the range above. Unknown means it came in before pages were recorded."
        bodyClassName="p-0"
      >
        <TableScroll>
          <Table>
            <THead>
              <tr>
                <TH>Page</TH>
                <TH className="text-right">Sign-ups</TH>
                <TH className="text-right">Confirmed</TH>
              </tr>
            </THead>
            <tbody>
              {summary.reminderPages.length ? (
                summary.reminderPages.map((r) => (
                  <TR key={r.page}>
                    <TD className="font-medium">{r.page}</TD>
                    <TD className="tnum text-right font-semibold">{r.optIns}</TD>
                    <TD className="tnum text-right">{r.confirmed}</TD>
                  </TR>
                ))
              ) : (
                <TR>
                  <TD colSpan={3} className="text-muted">
                    No reminder sign-ups in this range yet.
                  </TD>
                </TR>
              )}
            </tbody>
          </Table>
        </TableScroll>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Free reminders">
          <KeyValues
            items={[
              { term: "Sign-ups", value: summary.reminders.optIns },
              { term: "Confirmed", value: summary.reminders.confirmed },
              { term: "Unsubscribes", value: summary.reminders.unsubscribed },
              { term: "Active subscribers (all time)", value: summary.reminders.activeSubscribers },
              { term: "Reminders sent", value: summary.reminders.sent },
              { term: "Reminder to site visit", value: summary.reminders.clicks },
              { term: "Reminder to filing start", value: summary.reminders.startsFromReminder },
              { term: "Reminder to paid order", value: summary.reminders.paidFromReminder },
            ]}
          />
        </Panel>
        <Panel title="Manual outreach" actions={<Link className="text-sm underline" href="/admin/acquisition/prospects">Open list</Link>}>
          <KeyValues
            items={[
              { term: "Businesses on research lists", value: activity.total },
              { term: "Contacted in the last 7 days", value: activity.contactedSince },
              ...Object.entries(activity.byStatus).map(([k, v]) => ({ term: humanize(k), value: v })),
            ]}
          />
        </Panel>
        <Panel title="Referral partners" actions={<Link className="text-sm underline" href="/admin/acquisition/partners">Open pipeline</Link>}>
          <KeyValues
            items={[
              { term: "Partners tracked", value: partners.length },
              { term: "Interested or active", value: partners.filter((p) => p.status === "interested" || p.status === "active").length },
              { term: "Customers referred", value: referred },
              { term: "Referred service revenue", value: money(partners.reduce((n, p) => n + p.serviceRevenueCents, 0)) },
            ]}
          />
        </Panel>
      </div>

      <Panel title="Launch checks" description="Technical switches behind the site. Nothing to do here unless a line says Missing or Not delivering.">
        <KeyValues
          items={[
            { term: "Search indexing", value: isIndexable() ? "On (production)" : "Off on this deployment" },
            { term: "Transactional email", value: email.delivering ? "Delivering" : `Not delivering: ${email.reason ?? email.mode}` },
            {
              term: "Postal address for reminder emails",
              value: site.postalAddress ? "Configured" : "Missing: subscriber reminders are skipped until NEXT_PUBLIC_POSTAL_ADDRESS is set",
            },
            { term: "Postcard mailing", value: process.env.MAIL_SENDS_ENABLED === "true" ? "ON" : "Off (MAIL_SENDS_ENABLED not true)" },
            { term: "Cold email", value: process.env.MARKETING_SENDS_ENABLED === "true" ? "ON" : "Off (MARKETING_SENDS_ENABLED not true)" },
            { term: "Partner link format", value: "https://www.getfilewell.com/?ref=<code>" },
            ...[...new Set<string>([...LIVE_STATES, ...EXPANSION_STATES])].sort().map((st) => ({
              term: `${getJurisdiction(st)?.name ?? st} switches`,
              value: `Business lookup ${stateLookupEnabled(st) ? "on" : "off"} · Report filed by us ${stateSalesEnabled(st) ? "on" : "off"}${
                openQuestionsFor(st).length ? ` · Waiting on answers: ${openQuestionsFor(st).map((q) => q.key).join(", ")}` : ""
              }`,
            })),
          ]}
        />
        {summary.truncated ? <p className="mt-3 text-sm text-warning">Only the first 100,000 events in this period were counted.</p> : null}
      </Panel>
    </div>
  );
}
