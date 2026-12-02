import "server-only";
import { isProductionEnvironment } from "@/config/site";
import { formatCents } from "@/lib/domain/money";
import { loadFilingContext } from "@/lib/filings/context";
import { sendNotification } from "@/lib/notifications/send";
import { SERVICES, isServiceCode } from "@/lib/services/catalog";
import { isOrderableService } from "@/lib/services/orders";
import { createAdminClient } from "@/lib/supabase/admin";

export const CHECKOUT_EXPIRED_TEMPLATE = "checkout_expired";

/** At most one of these emails per customer in this window, however many checkouts they leave. */
export const CHECKOUT_EXPIRED_COOLDOWN_DAYS = 7;

/** A checkout older than this when it expires is stale (a delayed or replayed event): no email. */
export const CHECKOUT_EXPIRED_MAX_AGE_HOURS = 72;

export type CheckoutRecoveryResult =
  | { status: "sent" | "suppressed" | "failed" | "duplicate" }
  | { status: "skipped"; reason: string };

interface PaymentRow {
  id: string;
  order_id: string;
  user_id: string;
  status: string;
  purpose: string | null;
  created_at: string;
}

interface OrderSnapshot {
  service?: string;
  situation?: string;
  state_code?: string;
  state_name?: string;
  entity_type?: string;
  report_name?: string;
  business_name?: string;
}

/**
 * After a checkout session closes unpaid, email the customer once to say nothing was
 * charged, their details are saved, and how to finish. Never for a paid order, a
 * customer who has since started another checkout, or one emailed in the last week.
 */
export async function afterCheckoutExpired(paymentId: string, now: Date = new Date()): Promise<CheckoutRecoveryResult> {
  const db = createAdminClient();

  const { data: payment } = await db
    .from("payments")
    .select("id, order_id, user_id, status, purpose, created_at")
    .eq("id", paymentId)
    .maybeSingle();
  const p = payment as PaymentRow | null;
  if (!p) return { status: "skipped", reason: "payment not found" };
  if (p.status !== "expired") return { status: "skipped", reason: `payment ${p.status}` };
  if (p.purpose && p.purpose !== "checkout") return { status: "skipped", reason: `purpose ${p.purpose}` };
  if (now.getTime() - new Date(p.created_at).getTime() > CHECKOUT_EXPIRED_MAX_AGE_HOURS * 3600_000) {
    return { status: "skipped", reason: "stale checkout" };
  }

  const { data: order } = await db
    .from("orders")
    .select("id, user_id, business_id, order_type, status, total_cents, payment_mode, pricing_snapshot")
    .eq("id", p.order_id)
    .maybeSingle();
  if (!order) return { status: "skipped", reason: "order not found" };
  if (order.status === "paid") return { status: "skipped", reason: "order paid" };
  if (order.order_type !== "business_services" && order.order_type !== "annual_report") {
    return { status: "skipped", reason: `order type ${order.order_type}` };
  }

  // They came back and started (or finished) another checkout: that one speaks for itself.
  const { data: later } = await db
    .from("payments")
    .select("id")
    .eq("user_id", p.user_id)
    .gt("created_at", p.created_at)
    .neq("id", p.id)
    .limit(1);
  if ((later ?? []).length > 0) return { status: "skipped", reason: "newer checkout" };

  const since = new Date(now.getTime() - CHECKOUT_EXPIRED_COOLDOWN_DAYS * 86400_000).toISOString();
  const { data: recent } = await db
    .from("notifications")
    .select("id")
    .eq("user_id", p.user_id)
    .eq("template_key", CHECKOUT_EXPIRED_TEMPLATE)
    .gte("created_at", since)
    .limit(1);
  if ((recent ?? []).length > 0) return { status: "skipped", reason: "emailed recently" };

  const details =
    order.order_type === "business_services"
      ? await serviceDetails(order.business_id as string | null, (order.pricing_snapshot ?? {}) as OrderSnapshot)
      : await filingDetails(order.id as string);
  if (!details) return { status: "skipped", reason: "order details not found" };

  const { data: profile } = await db.from("profiles").select("full_name").eq("id", p.user_id).maybeSingle();
  const firstName = String(profile?.full_name ?? "").trim().split(/\s+/)[0] ?? "";

  const result = await sendNotification({
    userId: p.user_id,
    templateKey: CHECKOUT_EXPIRED_TEMPLATE,
    dedupeKey: `${CHECKOUT_EXPIRED_TEMPLATE}:${p.id}`,
    vars: {
      greeting: firstName ? `Hi ${firstName},` : "Hi,",
      company_name: details.companyName,
      // Ends the sentence without doubling a name's own final period ("L.L.C.").
      company_name_end: details.companyName.endsWith(".") ? details.companyName : `${details.companyName}.`,
      state_name: details.stateName,
      order_name: details.orderName,
      amount: formatCents(order.total_cents as number),
      included_note: details.includedNote,
    },
    ctaPath: details.ctaPath,
    businessId: (order.business_id as string | null) ?? details.businessId,
    filingId: details.filingId,
    suppressReason: isProductionEnvironment() && order.payment_mode !== "live" ? "test-mode payment (no real charge)" : null,
  });
  return { status: result.status };
}

interface Details {
  companyName: string;
  stateName: string;
  orderName: string;
  includedNote: string;
  ctaPath: string;
  businessId: string | null;
  filingId: string | null;
}

async function serviceDetails(businessId: string | null, snap: OrderSnapshot): Promise<Details> {
  const db = createAdminClient();
  const { data: business } = businessId
    ? await db.from("businesses").select("legal_name").eq("id", businessId).maybeSingle()
    : { data: null };
  const service = isServiceCode(snap.service) ? snap.service : "registered_agent";
  const stateName = snap.state_name ?? snap.state_code ?? "";
  const switching = service === "registered_agent" && snap.situation === "switching";
  const orderName =
    service === "registered_agent"
      ? switching
        ? "registered agent switch"
        : "registered agent service"
      : service === "provider_annual_report"
        ? (snap.report_name ?? "annual report").toLowerCase()
        : service === "formation"
          ? "business formation"
          : SERVICES[service].name.toLowerCase();
  const includedNote = switching && stateName ? ` Filing the change of registered agent with ${stateName} is included.` : "";
  const ctaPath =
    service === "formation" && snap.state_code
      ? `/dashboard/services/formation?state=${snap.state_code}&type=${snap.entity_type ?? "llc"}`
      : service === "provider_annual_report" && snap.state_code
        ? `/dashboard/services/annual-report?state=${snap.state_code}&type=${snap.entity_type ?? "llc"}`
        : businessId
          ? `/dashboard/services/new?business=${businessId}${isOrderableService(service) ? `&service=${service}` : ""}`
          : "/dashboard";
  return {
    companyName: (business?.legal_name as string | undefined) ?? snap.business_name ?? "your business",
    stateName,
    orderName,
    includedNote,
    ctaPath,
    businessId,
    filingId: null,
  };
}

async function filingDetails(orderId: string): Promise<Details | null> {
  const { data: filing } = await createAdminClient().from("filings").select("id").eq("order_id", orderId).maybeSingle();
  const ctx = filing ? await loadFilingContext(filing.id as string) : null;
  if (!ctx) return null;
  return {
    companyName: String(ctx.vars.company_name ?? "your business"),
    stateName: String(ctx.vars.state_name ?? ""),
    orderName: String(ctx.vars.filing_title ?? "filing"),
    includedNote: "",
    ctaPath: `/file/${ctx.filing.id}/checkout`,
    businessId: ctx.filing.businessId,
    filingId: ctx.filing.id,
  };
}
