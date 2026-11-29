-- Acquisition dashboard: ad spend, our own test accounts, and service requests.
--
-- ad_spend_days            one row per day, source and campaign with what that day cost, so
--                          the dashboard can show spend and cost per visit for any range.
-- analytics_test_accounts  accounts whose visits, checkouts and orders are ours (tests), so
--                          real numbers aren't mixed with ours.
-- service_requested        new analytics event: a request-based filing (amendment, EIN, ...)
--                          sent from the public request form.
--
-- Access: service role only (RLS on, no policies, privileges revoked from anon and
-- authenticated), like the other acquisition tables. Additive: no existing column changes.

create table if not exists public.ad_spend_days (
  day date not null,
  source text not null default 'google_ads' check (source ~ '^[a-z0-9_]{1,40}$'),
  campaign text not null default '' check (char_length(campaign) <= 120),
  cost_cents int not null check (cost_cents >= 0),
  clicks int check (clicks is null or clicks >= 0),
  impressions int check (impressions is null or impressions >= 0),
  recorded_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (day, source, campaign)
);

create table if not exists public.analytics_test_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  marked_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.ad_spend_days enable row level security;
alter table public.analytics_test_accounts enable row level security;
revoke all on public.ad_spend_days, public.analytics_test_accounts from anon, authenticated;

alter table public.analytics_events drop constraint if exists analytics_events_event_name_check;
alter table public.analytics_events add constraint analytics_events_event_name_check check (event_name in (
  'landing_viewed', 'state_page_viewed', 'lookup_started', 'lookup_completed',
  'filing_cta_clicked', 'intake_started', 'intake_completed', 'checkout_started',
  'checkout_cancelled', 'payment_completed', 'reminder_clicked', 'filing_completed',
  'registry_search', 'registry_selected', 'prefill_applied', 'prefill_confirmed', 'outreach_clicked',
  'visit_started', 'reminder_opt_in', 'reminder_confirmed', 'reminder_unsubscribed', 'reminder_sent',
  'service_page_viewed', 'checkout_abandoned', 'subscription_renewed', 'subscription_cancelled', 'refund_issued',
  'service_requested'));
