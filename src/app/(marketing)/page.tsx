import { ArrowRight, BellSlash, Buildings, CalendarCheck, CalendarX, ChatCircleText, CheckCircle, Envelope, SealCheck, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { TrackView } from "@/components/analytics/track-view";
import { PriceBreakdown } from "@/components/compliance/price-breakdown";
import { Photo } from "@/components/media/photo";
import { planOffers } from "@/lib/services/plan-offers";
import { pickableStates } from "@/lib/services/state-services";
import { moreServices } from "@/lib/services/more-services";
import { MoreServicesGrid } from "@/components/marketing/more-services-grid";
import { PlanCards } from "@/components/marketing/plan-cards";
import { FilingCtaLink } from "@/components/marketing/cta-link";
import { DisclaimerNote } from "@/components/marketing/disclaimer";
import { FaqList } from "@/components/marketing/faq";
import { FilingProcess } from "@/components/marketing/filing-process";
import { HeroStatusCard } from "@/components/marketing/hero-status-card";
import { JsonLd } from "@/components/marketing/json-ld";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Section, SectionHeading } from "@/components/marketing/section";
import { ButtonLink, textLinkClasses } from "@/components/ui/button";
import { Container } from "@/components/ui/surface";
import { StatePicker } from "@/components/funnel/state-picker";
import { lookupStates, stateSalesEnabled } from "@/lib/compliance/launch";
import { Receipt } from "@/components/visual/receipt";
import { ReminderTimeline } from "@/components/visual/reminder-timeline";
import { publicQuote } from "@/lib/compliance/public-quote";
import { findRule, getJurisdiction, listJurisdictions, rulesForState } from "@/lib/compliance/registry";
import { PENNSYLVANIA_FACTS } from "@/lib/compliance/states/pennsylvania";
import type { FaqItem } from "@/lib/compliance/types";
import { verifiedText } from "@/lib/compliance/view";
import { formatLongDate, todayInTimeZone } from "@/lib/domain/dates";
import { formatCents } from "@/lib/domain/money";
import { DEFAULT_REMINDER_OFFSETS, planReminders } from "@/lib/domain/reminders";
import { ENTITY_TYPE_SLUGS } from "@/lib/domain/types";
import { agencyShortName, dueGroups } from "@/lib/seo/content";
import { ENTITY_COPY } from "@/lib/seo/entities";
import { heroRule } from "@/lib/seo/hero-rule";
import { businessServicesIndexable, formationOpenStates } from "@/lib/registered-agent/sales";
import { providerReportOpenStates } from "@/lib/registered-agent/provider-report";
import { placesText } from "@/lib/registered-agent/public-copy";
import { faqJsonLd, graph, organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";
import { homeMetadata, supportedStatesAnswer } from "@/lib/seo/home";
import { marketingPeriod } from "@/lib/seo/period";

// The status card and product preview count days to a deadline, so render on every
// request: a cached (stale-while-revalidate) copy could show yesterday's countdown.
export const revalidate = 0;

export function generateMetadata(): Metadata {
  return homeMetadata(businessServicesIndexable());
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function HomePage() {
  const pa = getJurisdiction("PA");
  const paRules = rulesForState("PA");
  const today = todayInTimeZone(pa?.timezone ?? "America/New_York");
  // The Pennsylvania deadline that comes next (December 31: limited partnerships and the
  // other filing entities; June 30: corporations; September 30: LLCs).
  const rule = heroRule(paRules, today)?.rule ?? findRule("PA", "llc");
  const entityCopy = rule ? ENTITY_COPY[rule.entityType] : ENTITY_COPY.llc;
  const marketing = rule ? marketingPeriod(rule) : null;
  const periodInfo = marketing?.period ? { period: marketing.period, missed: marketing.missed } : null;
  const quote = rule ? await publicQuote(rule) : null;
  const offers = await planOffers();
  const raPrice = offers.raCents;
  const agency = pa ? agencyShortName(pa) : "Pennsylvania Department of State";
  const stateName = pa?.name ?? "Pennsylvania";
  const groups = dueGroups(paRules);
  const reminderFor = (dueDate: string) =>
    planReminders(dueDate, DEFAULT_REMINDER_OFFSETS, today).find((r) => r.status === "scheduled")?.scheduledFor ?? null;
  // After the deadline the preview shows the missed report, which can still be filed.
  const previewPeriod = periodInfo ? (periodInfo.missed ?? periodInfo.period) : null;
  const nextReminder = periodInfo
    ? ((periodInfo.missed ? reminderFor(periodInfo.missed.dueDate) : null) ?? reminderFor(periodInfo.period.dueDate))
    : null;
  const directFee = rule ? formatCents(rule.stateFeeCents, { trimZeros: true }) : "$7";

  // Annual reports our partner agent files, counted only where we don't file ourselves.
  const partnerReportCodes = new Set(
    offers.providerReportCents !== undefined
      ? providerReportOpenStates()
          .map((s) => s.code)
          .filter((code) => !stateSalesEnabled(code))
      : [],
  );

  const faq: FaqItem[] = [
    {
      q: `Is ${site.name} a government agency?`,
      a: `No. ${site.name} is a private company that prepares and submits filings for businesses. We are not affiliated with or endorsed by any government agency.`,
    },
    {
      q: "What does it cost to have you file?",
      a: "The state fee plus our service fee. We show them as separate lines before you pay, and the state fee is passed through at cost. The pricing page lists every supported filing.",
    },
    {
      q: "Which states do you support?",
      a: supportedStatesAnswer(
        listJurisdictions().filter((j) => stateSalesEnabled(j.code)).map((j) => j.name),
        lookupStates()
          .filter((code) => !stateSalesEnabled(code) && !partnerReportCodes.has(code))
          .map((code) => getJurisdiction(code)?.name ?? code),
        {
          partnerReportStates: partnerReportCodes.size,
          registeredAgentEverywhere: raPrice !== undefined,
          formationPlaces: offers.formationCents !== undefined ? placesText(formationOpenStates()) : undefined,
        },
      ),
    },
    {
      q: "Do you give legal advice?",
      a: "No. We're not a law firm. We show published requirements with links to the official sources, and we file the information you provide and confirm.",
    },
  ];

  return (
    <>
      <TrackView event="landing_viewed" />
      <JsonLd data={graph(organizationJsonLd(), websiteJsonLd(), faqJsonLd(faq))} />

      {/* 1. Hero */}
      <section aria-labelledby="hero-title" className="overflow-hidden">
        <Container className="grid items-center gap-10 pb-16 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-14 lg:pb-24 lg:pt-16">
          <div className="grid gap-7">
            {raPrice !== undefined ? (
              <>
                <p className="inline-flex items-center gap-2 justify-self-start rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-fg shadow-card">
                  <span aria-hidden className="size-2 rounded-full bg-highlight" />
                  For LLCs and corporations in every state
                </p>
                <h1
                  id="hero-title"
                  className="max-w-[13ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] text-fg sm:text-[60px] lg:text-[72px]"
                >
                  Your state filings, <span className="mark-highlight">handled</span>.
                </h1>
                <p className="max-w-[36ch] text-lg leading-relaxed text-muted sm:text-xl">
                  Registered agent, annual reports and new businesses. Flat prices, with the state fee at cost.
                </p>
              </>
            ) : (
              <>
                <h1
                  id="hero-title"
                  className="max-w-[13ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] text-fg sm:text-[64px] lg:text-[76px]"
                >
                  Never miss a <span className="mark-highlight">business filing</span> again.
                </h1>
                <p className="max-w-[34ch] text-lg leading-relaxed text-muted sm:text-xl">
                  We&apos;ll tell you what&apos;s due before it becomes urgent, and file it for you when you ask.
                </p>
              </>
            )}
            {/* The main path: pick the state, then see everything we do there. */}
            <div id="find" className="grid scroll-mt-24 gap-3 rounded-[var(--radius-surface)] border border-border bg-surface p-4 shadow-card sm:p-5">
              <StatePicker states={pickableStates()} />
            </div>
            <p className="text-sm text-muted">
              Already have a business?{" "}
              <Link href="/find" className={textLinkClasses}>
                Check its annual report deadline
              </Link>
              .
            </p>
            {raPrice !== undefined ? (
              <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Why Filewell">
                {["State fee at cost", "Same price at renewal", "A person checks every filing"].map((t) => (
                  <li key={t} className="inline-flex items-center gap-1.5 text-[15px] font-medium text-fg">
                    <CheckCircle size={18} weight="fill" aria-hidden className="text-accent" />
                    {t}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="flex max-w-[46ch] items-start gap-2 text-sm leading-6 text-muted">
              <ShieldCheck size={18} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
              <span>{site.disclaimer}</span>
            </p>
          </div>

          <div className="relative lg:pl-6">
            <Photo
              photo="ownerCoffeeShop"
              priority
              sizes="(min-width: 1024px) 46vw, 100vw"
              className="aspect-[4/3] sm:aspect-[16/11] lg:aspect-[4/5]"
              focus="48% 30%"
              focusWide="54% 30%"
            />
            {raPrice !== undefined ? (
              <BusinessStatusCard className="relative z-10 mx-auto -mt-20 sm:-mt-28 lg:absolute lg:-left-10 lg:bottom-10 lg:mt-0" />
            ) : rule && periodInfo ? (
              <HeroStatusCard
                rule={rule}
                period={periodInfo.period}
                missed={periodInfo.missed}
                stateName={stateName}
                agency={agency}
                className="relative z-10 mx-auto -mt-20 sm:-mt-28 lg:absolute lg:-left-10 lg:bottom-10 lg:mt-0"
              />
            ) : null}
          </div>
        </Container>
        {raPrice === undefined && periodInfo?.missed && rule ? (
          <Container className="-mt-8 pb-10 lg:-mt-14">
            <p className="max-w-[70ch] text-[13px] leading-5 text-subtle">
              The {formatLongDate(periodInfo.missed.dueDate)} deadline for {stateName} {entityCopy.singular} annual reports has passed. If
              your {entityCopy.singular} hasn&apos;t filed its {periodInfo.missed.periodYear} report yet, it can still be filed.{" "}
              {rule.lateFeeSummary}
            </p>
          </Container>
        ) : null}
      </section>

      {/* Plans: what we sell, priced up front */}
      {raPrice !== undefined ? (
        <section aria-labelledby="plans-title" className="pb-16 sm:pb-24">
          <Container className="grid gap-10">
            <div className="grid justify-items-center gap-3 text-center">
              <h2 id="plans-title" className="text-[32px] font-semibold leading-[1.08] tracking-[-0.02em] text-fg sm:text-[44px]">
                Pick what you need
              </h2>
              <p className="max-w-[40ch] text-[17px] leading-relaxed text-muted">One flat fee each. The state&apos;s fee is passed through at cost.</p>
            </div>
            <PlanCards offers={offers} />
            <div className="grid gap-5 pt-6">
              <div className="grid justify-items-center gap-2 text-center">
                <h3 className="text-[24px] font-semibold leading-tight text-fg sm:text-[30px]">And everything after</h3>
                <p className="max-w-[46ch] text-[17px] leading-relaxed text-muted">
                  Changes, new states, closing up, certificates and tax IDs. In all 50 states and DC.
                </p>
              </div>
              <MoreServicesGrid />
            </div>
            <Link href="/business-services" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-1.5 justify-self-center`}>
              See every service
              <ArrowRight size={16} weight="bold" aria-hidden />
            </Link>
          </Container>
        </section>
      ) : null}

      {/* 2. The problem */}
      <Section labelledBy="problem-title" band>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <Photo
            photo="paperworkKitchenTable"
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="order-2 aspect-[16/10] lg:order-1 lg:aspect-[4/5]"
            focus="28% 45%"
          />
          {raPrice !== undefined ? (
            <div className="order-1 grid content-start gap-8 lg:order-2">
              <SectionHeading id="problem-title" title="Two things most states expect from your business." />
              <ul className="grid gap-3 sm:grid-cols-2">
                <NeedTile
                  icon={<Buildings size={22} weight="fill" aria-hidden />}
                  title="A registered agent"
                  body="An address in the state that accepts legal papers for you."
                />
                <NeedTile
                  icon={<CalendarCheck size={22} weight="fill" aria-hidden />}
                  title="An annual report"
                  body="Miss it and the state can dissolve your business."
                />
              </ul>
              <Link href="/states" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-1.5 justify-self-start`}>
                See your state&apos;s rules
                <ArrowRight size={16} weight="bold" aria-hidden />
              </Link>
            </div>
          ) : (
          <div className="order-1 grid content-start gap-8 lg:order-2">
            <SectionHeading
              id="problem-title"
              title="Annual reports are new, and easy to miss."
              lede={`Since ${PENNSYLVANIA_FACTS.firstRequiredYear}, most Pennsylvania businesses file one every year. Your deadline depends on what kind of business you are.`}
            />
            <ul className="grid gap-3 sm:grid-cols-3">
              {groups.map((g) => (
                <li key={g.day}>
                  <Link
                    href={`/annual-report/pennsylvania/${ENTITY_TYPE_SLUGS[g.rules[0].entityType]}`}
                    className="group flex h-full items-center gap-4 rounded-[var(--radius-surface)] border border-border bg-surface p-3.5 transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-card sm:grid sm:content-start sm:gap-3 sm:p-4"
                  >
                    <span className="grid w-16 shrink-0 overflow-hidden rounded-[10px] border border-border text-center">
                      <span className="bg-accent py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-fg">
                        {g.month ? MONTHS[g.month - 1] : "Due"}
                      </span>
                      <span className="tnum py-1 font-display text-2xl font-semibold text-fg">{g.dayOfMonth ?? "·"}</span>
                    </span>
                    <span className="text-[15px] font-semibold leading-snug text-fg group-hover:text-accent">
                      {g.who}
                      <span className="sr-only">: due {g.day}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-highlight-soft text-highlight-fg">
                <CalendarX size={18} weight="bold" aria-hidden />
              </span>
              <p className="text-[15px] leading-7 text-fg">
                Starting with reports due in {PENNSYLVANIA_FACTS.enforcementStartsWithReportsDueIn}, a business that
                doesn&apos;t file can be administratively dissolved six months after its due date.{" "}
                <span className="text-muted">Source: {agency}.</span>
              </p>
            </div>
          </div>
          )}
        </div>
      </Section>

      {/* 3. Filewell identifies what's due */}
      <Section labelledBy="know-title">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
          <div className="grid content-start gap-7">
            <SectionHeading
              id="know-title"
              title="See what's due, and when, in about a minute."
              lede="Tell us your state, your type of business and its name. You'll see the deadline, the state fee and the official source, with no account needed."
            />
            <ol className="grid gap-3">
              {["Your state", "Your type of business", "Your business name"].map((label, i) => (
                <li key={label} className="flex items-center gap-3 text-[17px] font-medium text-fg">
                  <span className="tnum grid size-8 place-items-center rounded-full border border-border-strong bg-surface font-display text-sm font-bold">
                    {i + 1}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
            <ButtonLink href="/find" size="lg" className="justify-self-start">
              Find my business
              <ArrowRight size={18} weight="bold" aria-hidden />
            </ButtonLink>
          </div>
          <div className="relative pb-10 sm:pb-16 lg:pb-20">
            <Photo
              photo="ownerLaptopDesk"
              sizes="(min-width: 1024px) 48vw, 100vw"
              className="aspect-[4/3] w-full sm:w-[86%]"
              focus="72% 40%"
            />
            {raPrice === undefined && rule && previewPeriod ? (
              <ProductPreview
                rule={rule}
                period={previewPeriod}
                stateName={stateName}
                nextReminder={nextReminder}
                className="relative z-10 -mt-24 ml-auto w-[94%] max-w-[26rem] sm:absolute sm:bottom-0 sm:right-0 sm:mt-0 sm:w-[62%]"
              />
            ) : null}
          </div>
        </div>
      </Section>

      {/* 4. We prepare and file it, if you want */}
      <Section labelledBy="file-title" band>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
          <SectionHeading id="file-title" title="Want it off your plate? We'll file it." />
          <p className="max-w-[46ch] text-[17px] leading-relaxed text-muted lg:justify-self-end lg:pb-1.5">
            You stay in control. We handle the paperwork when you ask us to, and send you the state&apos;s confirmation
            when it&apos;s done.
          </p>
        </div>
        <div className="mt-12">
          {raPrice !== undefined ? (
            <FilingProcess stateName="your state" agency="state's filing office" />
          ) : (
            <FilingProcess stateName={stateName} agency={agency} />
          )}
        </div>
      </Section>

      {/* 5. Reminders */}
      <Section labelledBy="reminders-title">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div className="grid content-start gap-7">
            <SectionHeading
              id="reminders-title"
              title="We'll tell you what's due before it becomes urgent."
              lede="Add your business and we email you 90, 60 and 30 days ahead, then closer to the date. Each reminder is checked again on the day it goes out."
            />
            <div className="flex items-start gap-4 rounded-[var(--radius-surface)] bg-highlight-soft p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-highlight-fg">
                <BellSlash size={20} weight="fill" aria-hidden />
              </span>
              <div className="grid gap-1">
                <p className="font-display text-lg font-semibold text-fg">Already filed it?</p>
                <p className="text-[15px] leading-6 text-fg/80">Tell us and the reminders stop. No need to explain.</p>
              </div>
            </div>
          </div>
          <Photo
            photo="deliOwnerPhone"
            sizes="(min-width: 1024px) 44vw, 100vw"
            className="aspect-[16/11]"
            focus="32% 45%"
          />
        </div>
        <ReminderTimeline offsets={DEFAULT_REMINDER_OFFSETS} className="mt-12" />
      </Section>

      {/* 6. Transparent pricing */}
      {raPrice !== undefined ? (
        <NationwidePricing offers={offers} />
      ) : (
        <>
      <Section labelledBy="pricing-title" band>
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-7">
            <SectionHeading
              id="pricing-title"
              title="Know the state fee before you pay us anything."
              lede="The state's fee and ours are always separate lines. The state fee is passed through at cost, and you see the total before you pay."
            />
            <div className="grid gap-4 rounded-[var(--radius-surface)] border border-border bg-surface p-5 sm:grid-cols-[auto_1fr] sm:items-center">
              <span className="font-display text-4xl font-semibold text-fg">{directFee}</span>
              <p className="text-[15px] leading-6 text-muted">
                <strong className="font-semibold text-fg">Example: Pennsylvania&apos;s state fee.</strong> Passed through at cost, with
                our service fee on its own line.
              </p>
            </div>
            <Link href="/pricing" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-1.5 justify-self-start`}>
              See all pricing
              <ArrowRight size={16} weight="bold" aria-hidden />
            </Link>
          </div>

          <Receipt
            title="If we file it for you"
            meta={`Example: ${stateName} ${entityCopy.singular} annual report`}
            className="mx-auto w-full max-w-md lg:rotate-[1.2deg]"
            footer={
              rule ? (
                <span className="flex items-start gap-2">
                  <SealCheck size={16} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  State fee verified against the {agency}, {verifiedText(rule.lastVerifiedAt)}.
                </span>
              ) : null
            }
          >
            {quote ? (
              <PriceBreakdown quote={quote} stateName={stateName} totalLabel="Total if we file it" />
            ) : (
              <p className="text-[15px] text-muted">
                State fee {directFee}. Our service fee is shown as its own line before you pay.
              </p>
            )}
            {rule ? (
              <div className="mt-5">
                <FilingCtaLink href={`/find?state=PA&entity=${rule.entityType}`} stateCode="PA" entityType={rule.entityType} className="w-full">
                  Have us file it
                </FilingCtaLink>
              </div>
            ) : null}
          </Receipt>
        </div>
      </Section>

        </>
      )}

      {/* 7. Questions + a person to talk to */}
      <Section labelledBy="faq-title">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-6">
            <SectionHeading id="faq-title" title="Questions, answered plainly." />
            <div className="grid gap-4 rounded-[var(--radius-surface)] border border-border bg-surface p-4">
              <Photo photo="designerOnPhone" sizes="22rem" className="aspect-[16/9]" rounded focus="55% 30%" decorative />
              <div className="grid gap-1 px-1">
                <p className="font-display text-lg font-semibold text-fg">Rather ask a person?</p>
                <p className="text-[15px] leading-6 text-muted">Someone on our team reads every message and writes back.</p>
              </div>
              <Link href="/help" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-2 px-1`}>
                <ChatCircleText size={18} weight="bold" aria-hidden />
                Get help
              </Link>
            </div>
          </div>
          <FaqList items={faq} />
        </div>
      </Section>

      {/* 8. Final call to action */}
      <section aria-labelledby="cta-title" className="px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[28px] bg-accent lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="order-2 grid content-center gap-6 px-6 py-12 sm:px-12 sm:py-16 lg:order-1 lg:px-16 lg:py-20">
            <h2 id="cta-title" className="max-w-[16ch] text-[32px] font-semibold leading-[1.08] text-accent-fg sm:text-[46px]">
              See everything we can do in your state.
            </h2>
            <p className="max-w-[40ch] text-[17px] leading-relaxed text-accent-fg/80 sm:text-lg">
              Pick your state and the prices show up right away. No account needed.
            </p>
            <ButtonLink href="/services" size="lg" variant="inverse" className="justify-self-start">
              Pick your state
              <ArrowRight size={18} weight="bold" aria-hidden />
            </ButtonLink>
          </div>
          <Photo
            photo="relaxedDesk"
            rounded={false}
            sizes="(min-width: 1024px) 640px, 100vw"
            className="order-1 aspect-[16/10] lg:order-2 lg:aspect-auto lg:min-h-[26rem]"
            focus="50% 30%"
            decorative
          />
        </div>
        <DisclaimerNote className="mx-auto mt-6 max-w-7xl" />
      </section>
    </>
  );
}

/** Every price at a glance, nationwide: the services with checkout, then the ones by request. */
async function NationwidePricing({ offers }: { offers: Awaited<ReturnType<typeof planOffers>> }) {
  const money = (c: number) => formatCents(c, { trimZeros: true });
  const rows: { label: string; price: string }[] = [
    ...(offers.raCents !== undefined ? [{ label: "Registered agent", price: `${money(offers.raCents)} / year` }] : []),
    ...(offers.reportFromCents !== undefined ? [{ label: "Annual report", price: `from ${money(offers.reportFromCents)} + state fee` }] : []),
    ...(offers.formationCents !== undefined ? [{ label: "Start an LLC or corporation", price: `${money(offers.formationCents)} + state fee` }] : []),
    { label: "Switch registered agent", price: "State fee only" },
    ...moreServices()
      .slice(0, 6)
      .map((m) => ({ label: m.name, price: `${money(m.feeCents)}${m.feeSuffix ? ` ${m.feeSuffix}` : ""}` })),
  ];
  return (
    <Section labelledBy="pricing-title" band>
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div className="grid content-start gap-7">
          <SectionHeading
            id="pricing-title"
            title="One flat fee. The state's fee at cost."
            lede="Our fee and the state's are always separate lines, and you see the total before you pay. Same prices in every state."
          />
          <Link href="/business-services" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-1.5 justify-self-start`}>
            See every service
            <ArrowRight size={16} weight="bold" aria-hidden />
          </Link>
        </div>
        <Receipt title="Our prices" meta="All 50 states and DC" className="mx-auto w-full max-w-md lg:rotate-[1.2deg]">
          <dl className="grid gap-2.5 text-[15px]">
            {rows.map((r) => (
              <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-dashed border-border pb-2.5 last:border-0">
                <dt className="text-muted">{r.label}</dt>
                <dd className="tnum text-right font-semibold text-fg">{r.price}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            <ButtonLink href="/business-services" className="w-full">
              Get started
              <ArrowRight size={16} weight="bold" aria-hidden />
            </ButtonLink>
          </div>
        </Receipt>
      </div>
    </Section>
  );
}

/** What the business needs, as one tile in the nationwide problem section. */
function NeedTile({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <li className="grid content-start gap-3 rounded-[var(--radius-surface)] border border-border bg-surface p-5">
      <span className="grid size-10 place-items-center rounded-full bg-highlight-soft text-highlight-fg">{icon}</span>
      <span className="font-display text-lg font-semibold text-fg">{title}</span>
      <span className="text-[15px] leading-6 text-muted">{body}</span>
    </li>
  );
}

/** Illustration on the hero photo: what a customer's dashboard shows once we handle both. */
function BusinessStatusCard({ className = "" }: { className?: string }) {
  const rows = [
    { icon: <Buildings size={18} weight="fill" aria-hidden />, label: "Registered agent", value: "Active" },
    { icon: <Envelope size={18} weight="fill" aria-hidden />, label: "Legal mail", value: "Scanned to you" },
    { icon: <CalendarCheck size={18} weight="fill" aria-hidden />, label: "Annual report", value: "Filed" },
  ];
  return (
    <div aria-hidden className={`w-[min(20rem,90%)] rounded-[var(--radius-surface)] border border-border bg-surface p-4 shadow-card ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Your business</p>
      <ul className="mt-3 grid gap-2.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-3 text-[15px]">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-highlight-soft text-highlight-fg">{r.icon}</span>
            <span className="flex-1 font-medium text-fg">{r.label}</span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
              <CheckCircle size={16} weight="fill" aria-hidden />
              {r.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
