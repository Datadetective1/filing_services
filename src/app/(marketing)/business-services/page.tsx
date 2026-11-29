import { Buildings, Envelope, IdentificationCard, MapPin, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StatePicker } from "@/components/funnel/state-picker";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { DisclaimerNote } from "@/components/marketing/disclaimer";
import { JsonLd } from "@/components/marketing/json-ld";
import { MoreServicesGrid } from "@/components/marketing/more-services-grid";
import { PlanCards, plansFrom } from "@/components/marketing/plan-cards";
import { Container } from "@/components/ui/surface";
import { StateTileMap } from "@/components/visual/state-tile-map";
import { formatCents } from "@/lib/domain/money";
import { businessServicesIndexable, businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { breadcrumbJsonLd, graph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { moreServices } from "@/lib/services/more-services";
import { planOffers } from "@/lib/services/plan-offers";
import { pickableStates } from "@/lib/services/state-services";

export const revalidate = 3600;

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: "Every Business Filing, in Every State",
    description:
      "Registered agent, annual reports, new businesses, amendments, foreign qualification, dissolution, reinstatement, good standing certificates, EINs and more, in all 50 states and DC. Flat fees, state fees at cost.",
    path: "/business-services",
    noindex: !businessServicesIndexable(),
  });
}

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "All services", path: "/business-services" },
];

/** What a registered agent subscription includes beyond receiving legal papers. */
const AGENT_PERKS = [
  { icon: Buildings, title: "Legal papers handled", body: "Lawsuits and state notices are received for you, scanned and emailed." },
  { icon: MapPin, title: "Keep your home address private", body: "Where your state allows it, list our address as your business address instead of your home." },
  { icon: Envelope, title: "State mail included", body: "Mail from the state is scanned to your dashboard." },
  { icon: IdentificationCard, title: "One price, every state", body: "The same yearly price in all 50 states and DC, and at renewal." },
];

export default async function AllServicesPage() {
  if (!businessServicesPagesEnabled()) notFound();
  const offers = await planOffers();
  const count = moreServices().length;
  const states = pickableStates();
  const hasPlans = plansFrom(offers).length > 0;

  return (
    <>
      <JsonLd data={graph(breadcrumbJsonLd(CRUMBS))} />

      <section aria-labelledby="all-title" className="relative overflow-hidden bg-ink text-ink-fg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_10%,rgb(242_178_58/0.16),transparent_60%),radial-gradient(50rem_30rem_at_0%_100%,rgb(31_90_67/0.55),transparent_60%)]"
        />
        <Container className="relative grid items-center gap-10 pb-14 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:pb-20">
          <div className="grid content-start gap-8">
            <div className="[&_a]:text-ink-muted [&_a:hover]:text-ink-fg [&_ol]:text-ink-muted [&_[aria-current=page]]:text-ink-fg">
              <Breadcrumbs items={CRUMBS} />
            </div>
            <p className="inline-flex items-center gap-2 justify-self-start rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-sm font-medium">
              <span aria-hidden className="size-2 rounded-full bg-highlight shadow-[0_0_12px_rgb(242_178_58/0.9)]" />
              All 50 states and DC
            </p>
            <h1 id="all-title" className="max-w-[18ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[64px]">
              Every filing your business needs. <span className="text-highlight">One place.</span>
            </h1>
            <p className="max-w-[48ch] text-lg leading-relaxed text-ink-muted sm:text-xl">
              From forming the business to closing it, and every report and change in between. Flat fees, with the state&apos;s fee at cost.
            </p>
            <div className="max-w-xl rounded-[var(--radius-surface)] border border-white/12 bg-white/[0.05] p-5 backdrop-blur-sm">
              <StatePicker states={states} label="See prices in your state" cta="Show me" tone="glass" />
            </div>
          </div>
          <StateTileMap states={states} tilt className="mx-auto hidden w-full max-w-[34rem] py-4 sm:block lg:py-10" />
        </Container>
      </section>

      {hasPlans ? (
        <section aria-labelledby="core-title" className="grain bg-surface-2 py-14 sm:py-20">
          <Container className="grid gap-8">
            <div className="grid gap-3">
              <h2 id="core-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
                Order online in minutes
              </h2>
              <p className="max-w-[52ch] text-[17px] leading-relaxed text-muted">See the full total, state fee included, and pay at checkout.</p>
            </div>
            <PlanCards offers={offers} />
          </Container>
        </section>
      ) : null}

      {offers.raCents !== undefined ? (
        <section aria-labelledby="agent-title" className="py-14 sm:py-20">
          <Container className="grid gap-8">
            <div className="grid gap-3">
              <h2 id="agent-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
                More than an agent for {formatCents(offers.raCents, { trimZeros: true })} a year
              </h2>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {AGENT_PERKS.map(({ icon: Icon, title, body }) => (
                <li key={title} className="grid content-start gap-3 rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card">
                  <span className="grid size-10 place-items-center rounded-full bg-highlight-soft text-highlight-fg">
                    <Icon size={20} weight="fill" aria-hidden />
                  </span>
                  <span className="text-[17px] font-semibold text-fg">{title}</span>
                  <span className="text-[15px] leading-6 text-muted">{body}</span>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      <section aria-labelledby="more-title" className="grain bg-surface-2 py-14 sm:py-20">
        <Container className="grid gap-8">
          <div className="grid gap-3">
            <h2 id="more-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
              {count} more filings we handle
            </h2>
            <p className="flex max-w-[56ch] items-start gap-2 text-[17px] leading-relaxed text-muted">
              <ShieldCheck size={20} weight="fill" aria-hidden className="mt-1 shrink-0 text-accent" />
              Tell us what you need. We confirm your state&apos;s fee and email the exact total before you pay.
            </p>
          </div>
          <MoreServicesGrid />
          <DisclaimerNote />
        </Container>
      </section>
    </>
  );
}
