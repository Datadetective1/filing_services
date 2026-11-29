import { ArrowRight, CheckCircle, EnvelopeSimple, FileText, Receipt, SealCheck } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ServicePageView } from "@/components/analytics/service-page-view";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { DisclaimerNote } from "@/components/marketing/disclaimer";
import { FaqList } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { MoreServicesGrid } from "@/components/marketing/more-services-grid";
import { ServiceRequestForm } from "@/components/marketing/service-request-form";
import { textLinkClasses } from "@/components/ui/button";
import { Container } from "@/components/ui/surface";
import { formatCents } from "@/lib/domain/money";
import { businessServicesIndexable, businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { breadcrumbJsonLd, businessServiceJsonLd, faqJsonLd, graph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { isMoreServiceSlug, MORE_SERVICE_SLUGS, MORE_SERVICES, moreServicePath } from "@/lib/services/more-services";
import { pickableStateByCode, pickableStates } from "@/lib/services/state-services";

export function generateStaticParams() {
  return MORE_SERVICE_SLUGS.map((service) => ({ service }));
}

export async function generateMetadata(props: PageProps<"/business-services/[service]">): Promise<Metadata> {
  const { service } = await props.params;
  if (!isMoreServiceSlug(service)) return {};
  const s = MORE_SERVICES[service];
  const price = `${formatCents(s.feeCents, { trimZeros: true })}${s.feeSuffix ? ` ${s.feeSuffix}` : ""}`;
  return pageMetadata({
    title: `${s.title}: ${price}`,
    description: `${s.lede} In all 50 states and DC. ${price}, with the exact total emailed to you before you pay.`.slice(0, 300),
    path: moreServicePath(service),
    noindex: !businessServicesIndexable(),
  });
}

const money = (c: number) => formatCents(c, { trimZeros: true });

const STEPS = [
  { icon: FileText, title: "Tell us what you need", body: "A few details, no account needed." },
  { icon: Receipt, title: "Get the exact total", body: "We confirm your state's fee and email a secure payment link." },
  { icon: SealCheck, title: "We file it", body: "After you pay, we file it and send you the state's approval." },
];

export default async function MoreServicePage(props: PageProps<"/business-services/[service]">) {
  if (!businessServicesPagesEnabled()) notFound();
  const { service } = await props.params;
  if (!isMoreServiceSlug(service)) notFound();
  const s = MORE_SERVICES[service];
  const sp = await props.searchParams;
  const rawState = Array.isArray(sp.state) ? sp.state[0] : sp.state;
  const initialState = rawState ? (pickableStateByCode(rawState)?.code ?? "") : "";
  const states = pickableStates().map(({ code, name }) => ({ code, name }));
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "All services", path: "/business-services" },
    { name: s.name, path: moreServicePath(service) },
  ];

  return (
    <>
      <ServicePageView />
      <JsonLd
        data={graph(
          breadcrumbJsonLd(crumbs),
          businessServiceJsonLd({
            name: s.name,
            serviceType: s.name,
            description: s.lede,
            path: moreServicePath(service),
            offer: {
              name: s.name,
              priceCents: s.feeCents,
              description: s.feeSuffix ? "Our service fee. The state's fee is passed through at cost and confirmed before you pay." : "Our service fee. No government fee.",
            },
          }),
          faqJsonLd(s.faq),
        )}
      />

      <section aria-labelledby="service-title" className="relative overflow-hidden bg-ink text-ink-fg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_10%,rgb(242_178_58/0.16),transparent_60%),radial-gradient(50rem_30rem_at_0%_100%,rgb(31_90_67/0.55),transparent_60%)]"
        />
        <Container className="relative grid gap-10 pb-14 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-14 lg:pb-20">
          <div className="grid content-start gap-6">
            <div className="[&_a]:text-ink-muted [&_a:hover]:text-ink-fg [&_ol]:text-ink-muted [&_[aria-current=page]]:text-ink-fg">
              <Breadcrumbs items={crumbs} />
            </div>
            <p className="inline-flex items-center gap-2 justify-self-start rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-sm font-medium">
              <span aria-hidden className="size-2 rounded-full bg-highlight shadow-[0_0_12px_rgb(242_178_58/0.9)]" />
              All 50 states and DC
            </p>
            <h1 id="service-title" className="max-w-[16ch] text-[40px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[56px]">
              {s.title}
            </h1>
            <p className="max-w-[44ch] text-lg leading-relaxed text-ink-muted">{s.lede}</p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="tnum font-display text-[56px] font-semibold leading-none tracking-tight">{money(s.feeCents)}</span>
              <span className="text-ink-muted">{s.feeSuffix ?? "no government fee"}</span>
            </p>
            {s.altPrice ? (
              <p className="text-[15px] text-ink-muted">
                {s.altPrice.label}: <span className="tnum font-semibold text-ink-fg">{money(s.altPrice.feeCents)}</span>
              </p>
            ) : null}
            <ul className="grid gap-2.5" aria-label="Good for">
              {s.forWhom.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-[15px]">
                  <CheckCircle size={18} weight="fill" aria-hidden className="shrink-0 text-highlight" />
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <div id="request" className="scroll-mt-24 rounded-[var(--radius-surface)] border border-white/10 bg-surface p-5 text-fg shadow-lift sm:p-6">
            <h2 className="text-xl font-semibold">Request it</h2>
            <p className="mb-4 mt-1 text-[15px] text-muted">We email you the exact total before you pay anything.</p>
            <ServiceRequestForm
              service={service}
              serviceName={s.name}
              states={states}
              initialState={initialState}
              asksEntity={s.asksEntity}
              hasNoSsnOption={Boolean(s.altPrice)}
              detailsLabel={service === "amendment" ? "What's changing" : "Anything we should know"}
            />
          </div>
        </Container>
      </section>

      <section aria-labelledby="how-title" className="grain bg-surface-2 py-14 sm:py-20">
        <Container className="grid gap-8">
          <h2 id="how-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
            How it works
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="grid content-start gap-3 rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-highlight-soft text-highlight-fg">
                    <Icon size={20} weight="fill" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-subtle">Step {i + 1}</span>
                </span>
                <span className="text-lg font-semibold text-fg">{title}</span>
                <span className="text-[15px] leading-6 text-muted">{body}</span>
              </li>
            ))}
          </ol>
          <div className="grid gap-2">
            <p className="text-sm font-semibold text-fg">What we&apos;ll need</p>
            <ul className="flex flex-wrap gap-2">
              {s.needs.map((n) => (
                <li key={n} className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm text-fg">
                  {n}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section aria-labelledby="faq-title" className="py-14 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-4">
            <h2 id="faq-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
              Questions
            </h2>
            <Link href="/help" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-2 justify-self-start`}>
              <EnvelopeSimple size={18} weight="bold" aria-hidden />
              Ask a person
            </Link>
          </div>
          <FaqList items={s.faq} />
        </Container>
      </section>

      <section aria-labelledby="more-title" className="grain bg-surface-2 py-14 sm:py-20">
        <Container className="grid gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="more-title" className="text-[30px] font-semibold leading-[1.08] text-fg sm:text-[40px]">
              More we can file
            </h2>
            <Link href="/business-services" className={`${textLinkClasses} inline-flex min-h-11 items-center gap-1.5`}>
              All services
              <ArrowRight size={16} weight="bold" aria-hidden />
            </Link>
          </div>
          <MoreServicesGrid stateCode={initialState || undefined} />
          <DisclaimerNote />
        </Container>
      </section>
    </>
  );
}
