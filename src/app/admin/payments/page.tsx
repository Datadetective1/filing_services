import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill, TestOrderBadge } from "@/components/admin/badges";
import { formatDateTime, humanize, isoDaysAgo, money, shortId } from "@/components/admin/format";
import { ConsoleHeader, EmptyRow, JsonDetails, Panel, ScrollArea, SectionNav, Stat, StatStrip, tableLink } from "@/components/admin/layout-bits";
import { Table, TD, TH, THead, TR } from "@/components/admin/table";
import { isTestPayment } from "@/components/admin/operator-guidance";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/session";
import { paymentsNeedingReview } from "@/lib/payments/review";
import { createClient } from "@/lib/supabase/server";
import { filingIdsByOrder, one, profilesByIds, type ProfileEntry } from "../_lib/data";
import { MarkReviewedForm } from "./mark-reviewed-form";

export const metadata: Metadata = { title: "Payments" };

interface PaymentRow {
  id: string;
  order_id: string;
  user_id: string;
  provider: string;
  mode: string;
  status: string;
  amount_cents: number;
  amount_refunded_cents: number;
  failure_reason: string | null;
  requires_review: boolean;
  review_reason: string | null;
  created_at: string;
  updated_at: string;
}

interface RefundRow {
  id: string;
  order_id: string;
  user_id: string;
  amount_cents: number;
  government_fee_cents: number;
  service_fee_cents: number;
  reason: string;
  status: string;
  created_at: string;
  /** The refunded order's payment mode: a sandbox or test-mode refund moved no money. */
  orders: { payment_mode: string } | { payment_mode: string }[] | null;
}

interface EventRow {
  id: string;
  provider: string;
  provider_event_id: string;
  event_type: string;
  received_at: string;
  processed_at: string | null;
  processing_error: string | null;
  attempts: number;
  payload: unknown;
}

export default async function PaymentsPage() {
  const staff = await requireStaff();
  const isAdmin = staff.role === "admin";
  const db = await createClient();
  const thirtyDaysAgo = isoDaysAgo(30);
  const cols = "id, order_id, user_id, provider, mode, status, amount_cents, amount_refunded_cents, failure_reason, requires_review, review_reason, created_at, updated_at";

  const [reviewRes, failedRes, recentRes, refundsRes, eventsRes, redeliveredRes, errorCountRes] = await Promise.all([
    paymentsNeedingReview<PaymentRow>(db, cols, { limit: 100 }),
    db.from("payments").select(cols).eq("status", "failed").gte("updated_at", thirtyDaysAgo).order("updated_at", { ascending: false }).limit(100),
    db.from("payments").select(cols).order("created_at", { ascending: false }).limit(50),
    db.from("refunds").select("id, order_id, user_id, amount_cents, government_fee_cents, service_fee_cents, reason, status, created_at, orders(payment_mode)").order("created_at", { ascending: false }).limit(50),
    db
      .from("payment_events")
      .select("id, provider, provider_event_id, event_type, received_at, processed_at, processing_error, attempts, payload")
      .not("processing_error", "is", null)
      .order("received_at", { ascending: false })
      .limit(50),
    db.from("payment_events").select("id", { count: "exact", head: true }).gt("attempts", 1),
    db.from("payment_events").select("id", { count: "exact", head: true }).not("processing_error", "is", null).is("processed_at", null),
  ]);

  const review = (reviewRes.data ?? []) as PaymentRow[];
  const failed = (failedRes.data ?? []) as PaymentRow[];
  const recent = (recentRes.data ?? []) as PaymentRow[];
  const refunds = (refundsRes.data ?? []) as RefundRow[];
  const events = (eventsRes.data ?? []) as EventRow[];
  const testRefunds = refunds.filter((r) => isTestPayment(one(r.orders)?.payment_mode)).length;

  const allOrders = [...review, ...failed, ...recent, ...refunds].map((r) => r.order_id);
  const [filingLinks, customers] = await Promise.all([
    filingIdsByOrder(allOrders),
    profilesByIds([...review, ...failed, ...recent, ...refunds].map((r) => r.user_id)),
  ]);

  return (
    <div className="grid grid-cols-1 gap-6">
      <ConsoleHeader title="Payments" description="Every charge, refund and failed payment, plus the messages Stripe sends us. Look here when a customer asks about a charge. Rows link to their filing where one exists." />

      <StatStrip cols={5}>
        <Stat label="Needs review" value={review.length} tone={review.length > 0 ? "danger" : "neutral"} />
        <Stat label="Failed, last 30 days" value={failed.length} tone={failed.length > 0 ? "danger" : "neutral"} />
        <Stat label="Unresolved webhook errors" value={errorCountRes.count ?? 0} tone={(errorCountRes.count ?? 0) > 0 ? "danger" : "neutral"} />
        <Stat label="Redelivered events" value={redeliveredRes.count ?? 0} hint="Attempted more than once. Repeats of processed events are ignored." />
        <Stat
          label="Recent refunds"
          value={refunds.length}
          hint={testRefunds ? `${testRefunds} of these are test refunds (no money moved).` : undefined}
          className="max-md:col-span-2"
        />
      </StatStrip>

      <SectionNav
        label="Sections"
        items={[
          { id: "review", label: "Needs review", count: review.length, alert: true },
          { id: "failed", label: "Failed", count: failed.length, alert: true },
          { id: "recent", label: "Recent" },
          { id: "refunds", label: "Refunds" },
          { id: "webhooks", label: "Webhook errors", count: errorCountRes.count ?? 0, alert: true },
        ]}
      />

      <Panel id="review" title="Payments requiring review" description={
          isAdmin
            ? "Amount or currency mismatches and other anomalies flagged while processing. After checking one in Stripe, mark it reviewed to clear it."
            : "Amount or currency mismatches and other anomalies flagged while processing. An admin clears each one after checking it."
        }
        bodyClassName="p-0"
      >
        <PaymentsTable rows={review} links={filingLinks} customers={customers} empty="No payments need review." showReason canMarkReviewed={isAdmin} />
      </Panel>

      <Panel id="failed" title="Failed payments, last 30 days" bodyClassName="p-0">
        <PaymentsTable rows={failed} links={filingLinks} customers={customers} empty="No failed payments in the last 30 days." showReason />
      </Panel>

      <Panel id="recent" title="Recent payments" description="The latest 50 payment attempts." bodyClassName="p-0">
        <PaymentsTable rows={recent} links={filingLinks} customers={customers} empty="No payments yet." />
      </Panel>

      <Panel id="refunds" title="Refunds" description="Government and service portions are recorded separately." bodyClassName="p-0">
        {refunds.length ? (
          <ScrollArea>
            <Table className="min-w-[56rem]">
              <THead>
                <tr>
                  <TH>Requested</TH>
                  <TH>Filing</TH>
                  <TH>Customer</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Government</TH>
                  <TH className="text-right">Service</TH>
                  <TH className="text-right">Total</TH>
                  <TH>Reason</TH>
                </tr>
              </THead>
              <tbody>
                {refunds.map((r) => (
                  <TR key={r.id}>
                    <TD className="tnum whitespace-nowrap">{formatDateTime(r.created_at)}</TD>
                    <TD>
                      <FilingLink link={filingLinks.get(r.order_id)} orderId={r.order_id} />
                    </TD>
                    <TD className="max-w-48 truncate text-muted">{customers.get(r.user_id)?.email ?? "Unknown"}</TD>
                    <TD>
                      <div className="flex flex-wrap items-center gap-1">
                        <StatusPill status={r.status} />
                        <TestOrderBadge mode={one(r.orders)?.payment_mode} />
                      </div>
                    </TD>
                    <TD className="tnum text-right">{money(r.government_fee_cents)}</TD>
                    <TD className="tnum text-right">{money(r.service_fee_cents)}</TD>
                    <TD className="tnum text-right font-medium">{money(r.amount_cents)}</TD>
                    <TD className="max-w-72 text-muted">{r.reason}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </ScrollArea>
        ) : (
          <div className="px-5 py-4">
            <EmptyRow>No refunds yet.</EmptyRow>
          </div>
        )}
      </Panel>

      <Panel
        id="webhooks"
        title="Webhook events with processing errors"
        description="The processor retries failed deliveries. Events stay here as a record even after a retry succeeds."
        bodyClassName="p-0"
      >
        {events.length ? (
          <ScrollArea>
            <Table className="min-w-[56rem]">
              <THead>
                <tr>
                  <TH>Received</TH>
                  <TH>Event</TH>
                  <TH>State</TH>
                  <TH className="text-right">Attempts</TH>
                  <TH>Error</TH>
                </tr>
              </THead>
              <tbody>
                {events.map((e) => (
                  <TR key={e.id}>
                    <TD valign="top" className="tnum whitespace-nowrap">
                      {formatDateTime(e.received_at)}
                    </TD>
                    <TD valign="top">
                      <span className="font-mono text-xs">{e.event_type}</span>
                      <span className="block text-xs text-muted">
                        {humanize(e.provider)} {e.provider_event_id}
                      </span>
                    </TD>
                    <TD valign="top">{e.processed_at ? <StatusPill status="resolved" tone="success" /> : <StatusPill status="unresolved" tone="danger" />}</TD>
                    <TD valign="top" className="tnum text-right">
                      {e.attempts}
                    </TD>
                    <TD valign="top" className="max-w-96">
                      <p className="text-danger">{e.processing_error}</p>
                      <JsonDetails label="Payload" value={e.payload} />
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </ScrollArea>
        ) : (
          <div className="px-5 py-4">
            <EmptyRow>No webhook processing errors.</EmptyRow>
          </div>
        )}
      </Panel>
    </div>
  );
}

function FilingLink({ link, orderId }: { link: { filingId: string; businessName: string | null } | undefined; orderId: string }) {
  if (!link) return <span className="font-mono text-xs text-muted">Order {shortId(orderId)}</span>;
  return (
    <Link className={`${tableLink} inline-block max-w-48 truncate align-top`} href={`/admin/filings/${link.filingId}#payment`}>
      {link.businessName ?? `Filing ${shortId(link.filingId)}`}
    </Link>
  );
}

function PaymentsTable({
  rows,
  links,
  customers,
  empty,
  showReason = false,
  canMarkReviewed = false,
}: {
  rows: PaymentRow[];
  links: Map<string, { filingId: string; businessName: string | null }>;
  customers: Map<string, ProfileEntry>;
  empty: string;
  showReason?: boolean;
  /** Admins only: a Mark reviewed control on each flagged row. */
  canMarkReviewed?: boolean;
}) {
  if (!rows.length) {
    return (
      <div className="px-5 py-4">
        <EmptyRow>{empty}</EmptyRow>
      </div>
    );
  }
  return (
    <ScrollArea>
      <Table className="min-w-[60rem]">
        <THead>
          <tr>
            <TH>Created</TH>
            <TH>Filing</TH>
            <TH>Customer</TH>
            <TH>Provider</TH>
            <TH>Status</TH>
            <TH className="text-right">Amount</TH>
            <TH className="text-right">Refunded</TH>
            {showReason ? <TH>Reason</TH> : null}
            {canMarkReviewed ? <TH>Review</TH> : null}
          </tr>
        </THead>
        <tbody>
          {rows.map((p) => (
            <TR key={p.id}>
              <TD className="tnum whitespace-nowrap">{formatDateTime(p.created_at)}</TD>
              <TD>
                <FilingLink link={links.get(p.order_id)} orderId={p.order_id} />
              </TD>
              <TD className="max-w-48 truncate text-muted">{customers.get(p.user_id)?.email ?? "Unknown"}</TD>
              <TD className="whitespace-nowrap">
                {humanize(p.provider)} <span className="text-muted">({p.mode})</span>
              </TD>
              <TD>
                <div className="flex flex-wrap items-center gap-1">
                  <PaymentStatusBadge status={p.status} />
                  <TestOrderBadge mode={p.mode} />
                  {p.requires_review ? <StatusPill status="needs review" tone="danger" /> : null}
                </div>
              </TD>
              <TD className="tnum text-right">{money(p.amount_cents)}</TD>
              <TD className="tnum text-right">{money(p.amount_refunded_cents)}</TD>
              {showReason ? <TD className="max-w-72 text-muted">{p.review_reason ?? p.failure_reason ?? ""}</TD> : null}
              {canMarkReviewed ? <TD valign="top">{p.requires_review ? <MarkReviewedForm paymentId={p.id} /> : null}</TD> : null}
            </TR>
          ))}
        </tbody>
      </Table>
    </ScrollArea>
  );
}
