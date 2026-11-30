import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ServicePageView } from "@/components/analytics/service-page-view";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { FilingCtaLink } from "@/components/marketing/cta-link";
import { FaqList } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { RaOtherStates } from "@/components/marketing/ra-state-links";
import { PageIntro, Section, SectionHeading } from "@/components/marketing/section";
import { buttonClasses, textLinkClasses } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/surface";
import { site } from "@/config/site";
import { formatCents } from "@/lib/domain/money";
import { ENTITY_TYPE_LABELS } from "@/lib/domain/types";
import { getRaJurisdictionBySlug, raJurisdictionsWithPublicFacts } from "@/lib/registered-agent/jurisdictions";
import { changeFeeText, formationLlcFeeText } from "@/lib/registered-agent/public-copy";
import { BUNDLE_STATES, bundleSalesOpen, businessServicesIndexable, businessServicesPagesEnabled, formationOpenStates, RA_ENTITY_TYPES } from "@/lib/registered-agent/sales";
import { formationStatePath } from "@/lib/seo/formation-pages";
import { PROVIDER_LEGAL_NAME } from "@/lib/services/catalog";
import { stateRegisteredAgentFaq } from "@/lib/services/public-faq";
import { publicServicePrices } from "@/lib/services/public-prices";
import { breadcrumbJsonLd, businessServiceJsonLd, faqJsonLd, graph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { raStartHref } from "@/lib/registered-agent/start-path";
import { businessSearchStateBySlug } from "@/lib/seo/business-search";
import { stateLookupEnabled } from "@/lib/compliance/launch";

export const revalidate = 3600;

/**
 * One page per jurisdiction whose change-of-agent form and fee we verified on the state's own
 * site. Every other jurisdiction has no page (no thin pages): its details appear at checkout
 * once verified.
 */
export function generateStaticParams() {
  return raJurisdictionsWithPublicFacts().map((j) => ({ state: j.slug }));
}
export const dynamicParams = false;

function load(slug: string) {
  const j = getRaJurisdictionBySlug(slug);
  return j && raJurisdictionsWithPublicFacts().some((x) => x.code === j.code) ? j : null;
}

export async function generateMetadata(props: PageProps<"/registered-agent/[state]">): Promise<Metadata> {
  const { state } = await props.params;
  const j = load(state);
  if (!j) return {};
  const ra = (await publicServicePrices()).registered_agent;
  const priceText = ra !== undefined ? formatCents(ra, { trimZeros: true }) : null;
  const price = priceText ? `${priceText} a year, the same at renewal. ` : "";
  return pageMetadata({
    title: priceText ? `Registered Agent in ${j.name}: ${priceText} a Year` : `Registered Agent in ${j.name}`,
    description: `Registered agent service in ${j.name} for LLCs and corporations. ${price}For a new business or a switch: we file the ${j.name} change of agent for you.`,
    path: `/registered-agent/${j.slug}`,
    noindex: !businessServicesIndexable(),
  });
}

export default async function RegisteredAgentStatePage(props: PageProps<"/registered-agent/[state]">) {
  if (!businessServicesPagesEnabled()) notFound();
  const { state } = await props.params;
  const j = load(state);
  if (!j || !j.changeOfAgent) notFound();
  const prices = await publicServicePrices();
  const change = j.changeOfAgent;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Registered agent", path: "/registered-agent" },
    { name: j.name, path: `/registered-agent/${j.slug}` },
  ];
  const checked = [...new Set(change.sources.map((s) => s.checkedAt))].sort().pop();
  const priceText = prices.registered_agent !== undefined ? formatCents(prices.registered_agent, { trimZeros: true }) : null;
  const changeFee = changeFeeText(j);
  const formationFee = formationLlcFeeText(j);
  const faq = stateRegisteredAgentFaq({ stateName: j.name, priceText, changeFormName: change.formName, appointmentProcess: j.appointmentProcess, changeFee });
  const costs = [
    ...(priceText ? [{ term: `${site.name} registered agent`, value: `${priceText} a year, every year` }] : []),
    ...(changeFee ? [{ term: "State fee to switch agents", value: changeFee }] : []),
    ...(formationFee ? [{ term: "State fee to form a new LLC", value: formationFee }] : []),
  ];
  // A free check visitors can run right now: the state's register search where we have one,
  // else the due date lookup. Nothing to buy, so it costs us nothing and earns the visit.
  const freeCheckHref =
    j.code === "PA"
      ? "/pennsylvania/business-search"
      : businessSearchStateBySlug(j.slug)
        ? `/business-search/${j.slug}`
        : stateLookupEnabled(j.code)
          ? `/find?state=${j.code}`
          : null;
  // Filewell files this state's annual reports itself: link the guide, and the bundle only while it can be bought.
  const filesAnnualReports = (BUNDLE_STATES as readonly string[]).includes(j.code);
  const bundle = filesAnnualReports && bundleSalesOpen() ? prices.ra_annual_report_bundle : undefined;
  const formsHere = formationOpenStates().some((s) => s.code === j.code);

  return (
    <>
      <ServicePageView stateCode={j.code} />
      <JsonLd
        data={graph(
          breadcrumbJsonLd(crumbs),
          businessServiceJsonLd({
            name: `${j.name} registered agent service`,
            serviceType: "Registered agent service",
            description: `Registered agent service in ${j.name}, including filing the change of registered agent with the state when you switch.`,
            path: `/registered-agent/${j.slug}`,
            stateName: j.name,
            offer:
              prices.registered_agent !== undefined
                ? { name: `${j.name} registered agent service, one year`, priceCents: prices.registered_agent, description: "Yearly price, the same at renewal. The state's fee for the change of agent is shown separately before you pay." }
                : undefined,
          }),
          faqJsonLd(faq),
        )}
      />
      <PageIntro
        breadcrumbs={<Breadcrumbs items={crumbs} />}
        title={`Registered agent service in ${j.name}`}
        lede={
          <p>
            {priceText ? `${priceText} a year, the same at renewal. ` : ""}
            For new and existing {j.name} LLCs and corporations. Switching from your current agent? We file the {j.name} change for you; you pay the
            state&apos;s fee.
          </p>
        }
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="grid content-start gap-6">
            {costs.length ? (
              <div className="grid gap-4">
                <SectionHeading title={`What it costs in ${j.name}`} />
                <dl className="grid gap-3 sm:grid-cols-3">
                  {costs.map((c) => (
                    <div key={c.term} className="rounded-[var(--radius-control)] border border-border bg-surface p-4">
                      <dt className="text-sm text-muted">{c.term}</dt>
                      <dd className="tnum mt-1 font-semibold text-fg">{c.value}</dd>
                    </div>
                  ))}
                </dl>
                {freeCheckHref ? (
                  <p className="text-[15px] leading-7 text-muted">
                    Free check: see when your {j.name} business&apos;s next report is due and get a reminder.{" "}
                    <Link href={freeCheckHref} className={textLinkClasses}>
                      Check my business
                    </Link>
                  </p>
                ) : null}
              </div>
            ) : null}
            <SectionHeading title={`Changing your registered agent in ${j.name}`} />
            <Card className="grid gap-3 p-5 text-[15px]">
              <p>
                <span className="font-semibold text-fg">The filing:</span> <span className="text-muted">{change.formName}</span>
              </p>
              <div>
                <p className="font-semibold text-fg">The state&apos;s fee</p>
                <ul className="mt-1 grid gap-1 text-muted">
                  {RA_ENTITY_TYPES.map((t) => {
                    const fee = change.governmentFeeCents[t];
                    return (
                      <li key={t}>
                        {ENTITY_TYPE_LABELS[t]}: {typeof fee === "number" ? (fee === 0 ? "no state fee" : formatCents(fee)) : "not verified yet, so we can't take this order online"}
                      </li>
                    );
                  })}
                </ul>
              </div>
              {change.newAgentConsentRequired ? (
                <p className="text-muted">The state requires the new agent&apos;s consent. We arrange it with our provider before the change is filed.</p>
              ) : null}
              <Link href={`/registered-agent/${j.slug}/change`} className={textLinkClasses}>
                How to change your registered agent in {j.name}, step by step
              </Link>
              <p className="text-muted">
                Our filing service for the change is included. Your registered agent service starts once the state&apos;s record shows {PROVIDER_LEGAL_NAME} as your agent.
              </p>
            </Card>
            <div className="grid gap-2">
              <h3 className="font-semibold text-fg">Sources{checked ? `, checked ${checked}` : ""}</h3>
              <ul className="grid gap-2 text-sm text-muted">
                {change.sources.filter((s, k, all) => all.findIndex((x) => x.url === s.url) === k).map((s) => (
                  <li key={s.url}>
                    {s.publisher}
                  </li>
                ))}
              </ul>
            </div>
            <Notice tone="neutral">
              <p>
                Filewell is a private company and is not affiliated with the state.
              </p>
            </Notice>
          </div>
          <div className="grid content-start gap-4">
            <Card className="grid content-start gap-3 p-5">
              <h2 className="text-lg font-semibold text-fg">Already have a {j.name} business?</h2>
              <p className="text-[15px] text-muted">Look up your business and we fill in the order for you.</p>
              <FilingCtaLink href={raStartHref("existing", j.code)} prefetch={false} stateCode={j.code} size="md">
                I already have a business
              </FilingCtaLink>
              <Link href="/registered-agent" className={textLinkClasses}>
                How registered agent service works
              </Link>
            </Card>
            <Card className="grid content-start gap-3 p-5">
              <h2 className="text-lg font-semibold text-fg">Starting a new business in {j.name}?</h2>
              <p className="text-[15px] text-muted">
                {j.appointmentProcess ?? "You name your registered agent when you form the business."} We give you our agent&apos;s details for your filing.
              </p>
              <Link href={raStartHref("new", j.code)} prefetch={false} className={buttonClasses("primary", "md")}>
                I&apos;m starting a business
              </Link>
              {formsHere ? (
                <Link href={formationStatePath(j.slug)} className={textLinkClasses}>
                  We can form your {j.name} business too
                </Link>
              ) : null}
            </Card>
            {filesAnnualReports ? (
              <Card className="grid content-start gap-3 p-5">
                <h2 className="text-lg font-semibold text-fg">We also file {j.name} annual reports</h2>
                <p className="text-[15px] text-muted">
                  {bundle !== undefined
                    ? `Registered agent and your annual report together for ${formatCents(bundle, { trimZeros: true })} a year plus the state's report fee.`
                    : "Keep your agent and your yearly report in one place."}
                </p>
                <Link href={`/annual-report/${j.slug}`} className={textLinkClasses}>
                  {j.name} annual report guide
                </Link>
              </Card>
            ) : null}
          </div>
        </div>
      </Section>
      <Section band>
        <SectionHeading title={`${j.name} registered agent questions`} />
        <FaqList items={faq} className="mt-8" />
      </Section>
      <Section>
        <RaOtherStates currentCode={j.code} title="Registered agent in other states" />
      </Section>
    </>
  );
}
