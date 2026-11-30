import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ServicePageView } from "@/components/analytics/service-page-view";
import { AgentStateStart } from "@/components/marketing/agent-state-start";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { FilingCtaLink } from "@/components/marketing/cta-link";
import { FaqList } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { PageIntro, Section, SectionHeading } from "@/components/marketing/section";
import { textLinkClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";
import { absoluteUrl } from "@/config/site";
import { formatCents } from "@/lib/domain/money";
import { raJurisdictionsWithPublicFacts } from "@/lib/registered-agent/jurisdictions";
import { bundleSalesOpen, businessServicesIndexable, businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { PROVIDER_LEGAL_NAME } from "@/lib/services/catalog";
import { REGISTERED_AGENT_FAQ } from "@/lib/services/public-faq";
import { publicServicePrices } from "@/lib/services/public-prices";
import { breadcrumbJsonLd, businessServiceJsonLd, faqJsonLd, graph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { raStartHref } from "@/lib/registered-agent/start-path";

export const revalidate = 3600;

/** "in all 50 states and DC" once every state and DC has a public page, otherwise null. */
function nationwideLabel(): string | null {
  const codes = new Set(raJurisdictionsWithPublicFacts().map((j) => j.code));
  return codes.size >= 51 && codes.has("DC") ? "in all 50 states and DC" : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const nationwide = nationwideLabel();
  const ra = (await publicServicePrices()).registered_agent;
  const price = ra !== undefined ? `${formatCents(ra, { trimZeros: true })} a year, the same at renewal. ` : "One yearly price, the same at renewal. ";
  return pageMetadata({
    title: nationwide ? "Registered Agent Service in All 50 States and DC" : "Registered Agent Service",
    description: `Registered agent service for LLCs and corporations${nationwide ? ` ${nationwide}` : ""}. ${price}Legal documents and notices go to your dashboard and your inbox.`,
    path: "/registered-agent",
    noindex: !businessServicesIndexable(),
  });
}

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Registered agent", path: "/registered-agent" },
];

const STEPS = [
  { title: "Order", body: "Tell us about your business and who we should contact. You see every charge, including any state fee, before you pay." },
  { title: "We set it up", body: `We place your order with ${PROVIDER_LEGAL_NAME} and, if you're switching, file the change with your state.` },
  { title: "We confirm it", body: "Your service becomes active once the appointment is confirmed (and the state's record shows the change). We email you when it does." },
  { title: "We forward what arrives", body: "We scan legal documents and government notices to your secure dashboard and email you, so you can read them from anywhere." },
];

const INCLUDED = [
  { title: "Legal papers, handled", body: "Lawsuits and official notices are received for your business, scanned to your dashboard and emailed to you." },
  { title: "Your home address kept private", body: "Where your state allows it, list our address as your business address and for your members or managers, instead of your home." },
  { title: "State mail scanned", body: "Letters from the state come to your dashboard, so a renewal notice never sits in a mailbox you don't check." },
  { title: "Every filing after", body: "Annual reports, amendments, foreign qualification and the rest, from the same account." },
];

export default async function RegisteredAgentPage() {
  if (!businessServicesPagesEnabled()) notFound();
  const prices = await publicServicePrices();
  const states = raJurisdictionsWithPublicFacts();
  const nationwide = nationwideLabel();
  const ra = prices.registered_agent;
  // Shown only while the bundle can actually be bought: a listed price that checkout refuses would mislead.
  const bundle = bundleSalesOpen() ? prices.ra_annual_report_bundle : undefined;

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbJsonLd(CRUMBS),
          businessServiceJsonLd({
            name: "Registered agent service",
            serviceType: "Registered agent service",
            description: "Registered agent service for LLCs and corporations. Legal documents and government notices are scanned to your dashboard and emailed to you.",
            path: "/registered-agent",
            offer:
              ra !== undefined
                ? { name: "Registered agent service, one year", priceCents: ra, description: "Yearly price, the same at renewal. Any state fee for changing your agent is shown separately before you pay." }
                : undefined,
          }),
          ...(bundle !== undefined
            ? [
                {
                  ...businessServiceJsonLd({
                  name: "Registered agent plus annual report filing",
                  serviceType: "Registered agent service with annual report filing",
                  description: "One year of registered agent service plus filing the business's annual report, where Filewell files annual reports. The state's report fee is charged at cost when the report is filed.",
                  path: "/registered-agent",
                  offer: {
                    name: "Registered agent plus annual report, one year",
                    priceCents: bundle,
                    description: "Yearly price plus the state's annual report fee, passed through at cost and shown before you pay.",
                  },
                  }),
                  "@id": absoluteUrl("/registered-agent#bundle"),
                },
              ]
            : []),
          faqJsonLd(REGISTERED_AGENT_FAQ),
        )}
      />
      <PageIntro
        breadcrumbs={<Breadcrumbs items={CRUMBS} />}
        title={
          <>
            Registered agent <span className="mark-highlight">service</span>
          </>
        }
        lede={
          <p>
            {ra !== undefined ? (
              <strong className="font-semibold text-fg">
                {formatCents(ra, { trimZeros: true })} a year{nationwide ? ` ${nationwide}` : ""}, and the same price every year it renews.{" "}
              </strong>
            ) : null}
            We receive lawsuits and state notices for your LLC or corporation, scan them to your dashboard and email you. Switching from another
            agent costs only the state&apos;s fee.
            {bundle !== undefined ? ` With annual report filing included, it's ${formatCents(bundle, { trimZeros: true })} a year plus the state report fee.` : ""}
          </p>
        }
      >
        <div className="grid gap-3">
          {states.length > 0 ? (
            <AgentStateStart states={states.map((j) => ({ code: j.code, name: j.name }))} />
          ) : (
            <FilingCtaLink href="/registered-agent/start" prefetch={false} className="w-fit">
              Get started
            </FilingCtaLink>
          )}
          {states.length > 0 ? null : (
            <p className="text-[15px] text-muted">
              Starting a new business?{" "}
              <Link href={raStartHref("new")} prefetch={false} className={textLinkClasses}>
                Get an agent for a new business
              </Link>
              .
            </p>
          )}
          <p className="text-sm text-subtle">The registered agent on the state&apos;s record is our provider, {PROVIDER_LEGAL_NAME}</p>
        </div>
      </PageIntro>
      <ServicePageView />

      <Section>
        <div className="grid max-w-2xl gap-10">
          <div className="grid content-start gap-4">
            <SectionHeading title="What it costs" />
            <dl className="grid gap-3 text-[15px]">
              {ra !== undefined ? (
                <div className="flex justify-between gap-4 border-b border-border pb-3">
                  <dt className="text-muted">Registered agent, per business, per state</dt>
                  <dd className="tnum font-semibold text-fg">{formatCents(ra, { trimZeros: true })} / year</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-b border-border pb-3">
                <dt className="text-muted">Switching from another agent</dt>
                <dd className="text-right font-semibold text-fg">State fee only; our filing is included</dd>
              </div>
              {bundle !== undefined ? (
                <div className="flex justify-between gap-4 border-b border-border pb-3">
                  <dt className="text-muted">Registered agent + annual report filing, where we file annual reports</dt>
                  <dd className="tnum font-semibold text-fg">{formatCents(bundle, { trimZeros: true })} / year + state report fee</dd>
                </div>
              ) : null}
            </dl>
            <p className="text-sm text-muted">
              Renews yearly at the same price. Turn off renewal any time. State fees are passed through at cost.
            </p>
          </div>
        </div>
      </Section>

      <Section>
        <SectionHeading title="What's included" />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INCLUDED.map((item) => (
            <li key={item.title}>
              <Card className="grid h-full content-start gap-2 p-5">
                <h3 className="text-lg font-semibold text-fg">{item.title}</h3>
                <p className="text-[15px] text-muted">{item.body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </Section>

      <Section band>
        <SectionHeading title="How it works" />
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="grid h-full content-start gap-2 p-5">
                <span className="text-sm font-semibold text-subtle">Step {i + 1}</span>
                <h3 className="text-lg font-semibold text-fg">{s.title}</h3>
                <p className="text-[15px] text-muted">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      {states.length > 0 ? (
        <Section>
          <SectionHeading
            title="Registered agent by state"
            lede={
              nationwide
                ? "Pick your state for its fees, the form to switch agents and how a new business names its agent. Every fact is checked on the state's own site."
                : "Where we've checked the state's own form and fee, the details are here. Other states: we'll show the fee at checkout once we've verified it."
            }
          />
          <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {states.map((j) => (
              <li key={j.code}>
                <Link href={`/registered-agent/${j.slug}`} className={textLinkClasses}>
                  {j.name}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section band>
        <SectionHeading title="Questions" />
        <FaqList items={REGISTERED_AGENT_FAQ} className="mt-8" />
      </Section>
    </>
  );
}
