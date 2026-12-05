import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServicePageView } from "@/components/analytics/service-page-view";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { FilingCtaLink } from "@/components/marketing/cta-link";
import { FaqList } from "@/components/marketing/faq";
import { FounderPackageVisual } from "@/components/marketing/founder-package-visual";
import { JsonLd } from "@/components/marketing/json-ld";
import { Section, SectionHeading } from "@/components/marketing/section";
import { Container, Notice } from "@/components/ui/surface";
import { formatCents } from "@/lib/domain/money";
import { businessServicesIndexable, businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { founderPackageOffers } from "@/lib/services/formation";
import { FOUNDER_PACKAGE_PATH, founderPackageStartPath } from "@/lib/services/founder-package";
import { breadcrumbJsonLd, businessServiceJsonLd, faqJsonLd, graph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const revalidate = 3600;

const money = (cents: number) => formatCents(cents, { trimZeros: true });

export async function generateMetadata(): Promise<Metadata> {
  const offers = await founderPackageOffers();
  const price = offers[0] ? `${money(offers[0].packageCents)} plus the state fee. ` : "";
  return pageMetadata({
    title: "US LLC for Non-US Founders: LLC, Registered Agent and EIN",
    description: `Form a US LLC from anywhere. ${price}We file the LLC, act as your registered agent and get your EIN without an SSN or ITIN.`,
    path: FOUNDER_PACKAGE_PATH,
    noindex: !businessServicesIndexable(),
  });
}

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Business formation", path: "/business-formation" },
  { name: "US LLC for non-US founders", path: FOUNDER_PACKAGE_PATH },
];

const STEPS = [
  { n: "01", title: "Order online", body: "Your LLC name, your address abroad and the owners. About five minutes, in any country." },
  { n: "02", title: "We file your LLC", body: "We file it with the state, with our registered agent on the record. The approval goes to your dashboard." },
  { n: "03", title: "We get your EIN", body: "Once the LLC is approved we apply to the IRS for you. Without an SSN this takes a few weeks." },
];

const FAQ = [
  {
    q: "Do I need a US Social Security number or ITIN?",
    a: "No. We apply for the EIN as an owner without one. The IRS takes longer for these, usually a few weeks after the LLC is approved.",
  },
  {
    q: "Do I need to travel to the US?",
    a: "No. You order and pay online, and the LLC approval and EIN letter come to your dashboard.",
  },
  {
    q: "What renews each year?",
    a: "Only the registered agent, at the same price every year. You can turn renewal off any time. The LLC filing and EIN are one-time.",
  },
  {
    q: "Does the state charge anything else later?",
    a: "Wyoming and Montana require a yearly report with a fee. New Mexico doesn't require one for LLCs.",
  },
  {
    q: "What about US taxes?",
    a: "A single-owner LLC owned by someone outside the US usually has to file IRS Form 5472 every year, even with no US income. We don't prepare tax returns, so plan to use an accountant for that.",
  },
  {
    q: "Is a US mailing address included?",
    a: "No. Our registered agent address receives legal papers and state notices for your LLC, and we scan them to your dashboard. It isn't a general mailing address.",
  },
];

export default async function FounderPackagePage() {
  if (!businessServicesPagesEnabled()) notFound();
  const offers = await founderPackageOffers();
  const first = offers[0];
  const renewal = offers.find((o) => o.renewalCents !== null)?.renewalCents ?? null;
  return (
    <>
      <ServicePageView />
      <JsonLd
        data={graph(
          breadcrumbJsonLd(CRUMBS),
          businessServiceJsonLd({
            name: "US LLC package for non-US founders",
            serviceType: "LLC formation, registered agent and EIN for non-US owners",
            description: "We form your US LLC, act as its registered agent and get its EIN for an owner without a US SSN or ITIN.",
            path: FOUNDER_PACKAGE_PATH,
          }),
          faqJsonLd(FAQ),
        )}
      />
      <div className="border-b border-border">
        <Container className="grid gap-8 py-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="grid gap-5">
            <Breadcrumbs items={CRUMBS} />
            <h1 className="max-w-3xl font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.03em] text-fg sm:text-[52px]">
              Your US LLC, agent and EIN. <span className="mark-highlight">No SSN needed.</span>
            </h1>
            {first ? (
              <p className="max-w-[46ch] text-[17px] leading-relaxed text-muted sm:text-lg">
                <strong className="font-semibold text-fg">{money(first.packageCents)} plus the state fee</strong>, for founders anywhere in the world. We file the LLC, act as its registered agent for the first year and get its EIN from the IRS.
              </p>
            ) : (
              <p className="max-w-[46ch] text-[17px] leading-relaxed text-muted sm:text-lg">
                We file your LLC, act as its registered agent and get its EIN from the IRS, for founders anywhere in the world.
              </p>
            )}
            {offers.length > 0 ? (
              <a href="#states" className="w-fit text-[15px] font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                Pick your state
              </a>
            ) : null}
          </div>
          <FounderPackageVisual stateCode={first?.code ?? "WY"} />
        </Container>
      </div>

      <Section>
        <div id="states" className="grid scroll-mt-24 gap-6">
          <SectionHeading title="Pick your state" />
          {offers.length === 0 ? (
            <Notice tone="info" title="Not open yet">
              <p>The founder package isn&apos;t open for orders yet. Nothing on this page is an offer to file today.</p>
            </Notice>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-3">
              {offers.map((o) => (
                <li key={o.code} className="grid gap-4 rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-[22px] font-semibold text-fg">{o.name}</span>
                    <span className="text-xs font-semibold tracking-widest text-subtle">{o.code}</span>
                  </div>
                  <div className="grid gap-1">
                    <span className="tnum font-display text-[34px] font-semibold leading-none text-fg">{money(o.totalCents)}</span>
                    <span className="text-sm text-muted">
                      {money(o.packageCents)} package + {money(o.stateFeeCents)} state fee
                    </span>
                  </div>
                  <FilingCtaLink href={founderPackageStartPath(o.code)} stateCode={o.code} entityType="llc" size="md" className="w-full" prefetch={false}>
                    Start in {o.name}
                  </FilingCtaLink>
                </li>
              ))}
            </ul>
          )}
          {renewal !== null ? (
            <p className="text-sm text-muted">
              After the first year only the registered agent renews, at {money(renewal)} a year. The state fee is passed through at cost.
            </p>
          ) : null}
        </div>
      </Section>

      <Section>
        <div className="grid gap-6">
          <SectionHeading title="How it works" />
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="grid gap-2 rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card">
                <span className="tnum font-display text-[13px] font-semibold tracking-widest text-accent">{s.n}</span>
                <span className="text-[16px] font-semibold text-fg">{s.title}</span>
                <span className="text-sm leading-6 text-muted">{s.body}</span>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section>
        <div className="grid gap-6">
          <SectionHeading title="Questions" />
          <FaqList items={FAQ} />
          <p className="text-sm text-muted">
            Private filing service. Not affiliated with or endorsed by any government agency. Not a law firm or tax adviser.
          </p>
        </div>
      </Section>
    </>
  );
}
