export const ANALYTICS_EVENTS = [
  "landing_viewed",
  "state_page_viewed",
  // The business lookup (/find) opened; properties.intent says when the visitor came for a registered agent.
  "lookup_viewed",
  "lookup_started",
  "lookup_completed",
  "filing_cta_clicked",
  "intake_started",
  "intake_completed",
  "checkout_started",
  "checkout_cancelled",
  "payment_completed",
  "reminder_clicked",
  "filing_completed",
  "registry_search",
  "registry_selected",
  "prefill_applied",
  "prefill_confirmed",
  "outreach_clicked",
  "visit_started",
  "reminder_opt_in",
  "reminder_confirmed",
  "reminder_unsubscribed",
  "reminder_sent",
  // Business services (registered agent, bundle, formation). The price variant shown is
  // recorded in properties.price_variant so pricing tests can be compared.
  "service_page_viewed",
  "checkout_abandoned",
  "subscription_renewed",
  "subscription_cancelled",
  "refund_issued",
  // A request-based filing (amendment, EIN, apostille and the rest) sent from the public
  // request form. Staff then send a payment link, so there is no checkout event for these.
  "service_requested",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export function isAnalyticsEvent(v: unknown): v is AnalyticsEvent {
  return typeof v === "string" && (ANALYTICS_EVENTS as readonly string[]).includes(v);
}

/** Funnel order shown in the admin dashboard. */
export const FUNNEL_STEPS: { event: AnalyticsEvent; label: string }[] = [
  { event: "landing_viewed", label: "Landing page" },
  { event: "state_page_viewed", label: "State page viewed" },
  { event: "lookup_viewed", label: "Lookup page viewed" },
  { event: "lookup_started", label: "Lookup started" },
  { event: "lookup_completed", label: "Lookup completed" },
  { event: "filing_cta_clicked", label: "“Have us file it” clicked" },
  { event: "intake_started", label: "Intake started" },
  { event: "intake_completed", label: "Intake completed" },
  { event: "checkout_started", label: "Checkout started" },
  { event: "payment_completed", label: "Payment completed" },
  { event: "filing_completed", label: "Filing completed" },
];
