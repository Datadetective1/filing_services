-- Record when the business lookup (/find) opens, beside lookup_started and lookup_completed,
-- so a visitor who leaves without typing shows up in the funnel.
alter table public.analytics_events drop constraint if exists analytics_events_event_name_check;
alter table public.analytics_events add constraint analytics_events_event_name_check check (event_name in (
  'landing_viewed', 'state_page_viewed', 'lookup_viewed', 'lookup_started', 'lookup_completed',
  'filing_cta_clicked', 'intake_started', 'intake_completed', 'checkout_started',
  'checkout_cancelled', 'payment_completed', 'reminder_clicked', 'filing_completed',
  'registry_search', 'registry_selected', 'prefill_applied', 'prefill_confirmed', 'outreach_clicked',
  'visit_started', 'reminder_opt_in', 'reminder_confirmed', 'reminder_unsubscribed', 'reminder_sent',
  'service_page_viewed', 'checkout_abandoned', 'subscription_renewed', 'subscription_cancelled', 'refund_issued',
  'service_requested'));
