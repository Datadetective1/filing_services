import { CaretDown, SealCheck } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { findRule, getJurisdiction, listJurisdictions } from "@/lib/compliance/registry";
import { formationDateRequired } from "@/lib/compliance/state-meta";
import { verifiedText } from "@/lib/compliance/view";
import { todayInTimeZone } from "@/lib/domain/dates";
import { ENTITY_TYPE_LABELS, ENTITY_TYPES, isEntityType } from "@/lib/domain/types";
import { readPendingLookup } from "@/lib/lookup/pending";
import { registryStates } from "@/lib/registry/sources";
import { LookupForm } from "@/components/funnel/lookup-form";
import { RegistrySearch } from "@/components/funnel/registry-search";
import type { LookupJurisdictionOption, LookupValues } from "@/components/funnel/types";
import { Photo } from "@/components/media/photo";
import { textLinkClasses } from "@/components/ui/button";
import { Container, Notice } from "@/components/ui/surface";
import { submitLookup } from "./actions";
import { searchRegistry, selectRegistryEntity } from "./registry-actions";
import { readLookupHomeJurisdiction } from "./lookup-extras";
import { businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { readServiceIntent } from "@/lib/services/intent";
import { publicServicePrices } from "@/lib/services/public-prices";
import { RA_JURISDICTIONS, changeOfAgentFeeCents } from "@/lib/registered-agent/jurisdictions";
import type { ChangeFees } from "@/lib/registered-agent/lookup-price";

export const metadata: Metadata = {
  title: "Find your business",
  description: "See what your business needs to file, when it's due and what it costs.",
  robots: { index: false, follow: false },
};

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function FindPage({ searchParams }: PageProps<"/find">) {
  const sp = await searchParams;
  const jurisdictions = listJurisdictions();
  // A visitor here for a registered agent doesn't need the annual report's formation date.
  const forAgent = businessServicesPagesEnabled() && (await readServiceIntent()) === "registered_agent";
  const codes = new Set(jurisdictions.map((j) => j.code));

  const options: LookupJurisdictionOption[] = [...jurisdictions]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((j) => ({
      code: j.code,
      name: j.name,
      formationRequired: !forAgent && formationDateRequired(j.code),
    }));

  // Start from what the visitor entered earlier (the "Edit details" path), then let
  // ?state= and ?entity= from a state page take precedence.
  const [pending, pendingHome] = await Promise.all([readPendingLookup(), readLookupHomeJurisdiction()]);
  const qsState = one(sp.state)?.toUpperCase();
  const qsEntity = one(sp.entity);

  const defaults: LookupValues = {
    legalName: one(sp.name)?.replace(/\s+/g, " ").trim().slice(0, 300) || pending?.legalName || "",
    // Annual report visitors start on Pennsylvania's register search, our deepest state. A
    // visitor here for a registered agent could be anywhere, so they pick their state.
    stateCode: qsState && codes.has(qsState) ? qsState : (pending?.stateCode ?? (forAgent ? "" : "PA")),
    entityType: qsEntity && isEntityType(qsEntity) ? qsEntity : (pending?.entityType ?? ""),
    formationDate: pending?.formationDate ?? "",
    entityNumber: pending?.entityNumber ?? "",
    isForeign: pending?.isForeign ?? false,
    homeJurisdiction: pendingHome ?? "",
    isNonprofit: pending?.isNonprofit ?? false,
    alreadyFiledThisYear: pending?.alreadyFiledThisYear ?? false,
  };

  const entityOptions = ENTITY_TYPES.map((t) => ({ value: t, label: ENTITY_TYPE_LABELS[t] }));

  // The trust note on the photo cites the verified Pennsylvania rules and when they were last checked.
  const pa = getJurisdiction("PA");
  const paRule = findRule("PA", "llc");
  const agency = pa?.agency.name.split(" - ")[0] ?? "Pennsylvania Department of State";

  // A visitor here for a registered agent sees the yearly price, and their state's change fee, before typing.
  const agentPriceCents = forAgent ? ((await publicServicePrices().catch(() => ({}))) as { registered_agent?: number }).registered_agent : undefined;
  const agentPrice =
    forAgent && typeof agentPriceCents === "number"
      ? {
          priceCents: agentPriceCents,
          changeFees: Object.fromEntries(
            RA_JURISDICTIONS.map((j): [string, ChangeFees] => [
              j.code,
              { llc: changeOfAgentFeeCents(j.code, "llc"), corporation: changeOfAgentFeeCents(j.code, "corporation") },
            ]),
          ),
        }
      : null;

  const lookupForm = (
    <LookupForm
      action={submitLookup}
      jurisdictions={options}
      entityOptions={entityOptions}
      defaults={defaults}
      maxDate={todayInTimeZone("America/New_York")}
      forAgent={forAgent}
      agentPrice={agentPrice}
    />
  );
  // Where the state's register can be searched, the search is the whole first step and the
  // typed form waits behind one tap, unless the visitor is coming back to edit what they typed.
  const searchFirst = !pending && registryStates().some((s) => s.code === defaults.stateCode);
  // A state was chosen (from a state page or the registered agent picker) but its register can't be
  // searched here: go straight to the short form, so the visitor isn't first shown a search that
  // doesn't list their state.
  const formOnly = Boolean(defaults.stateCode) && !registryStates().some((s) => s.code === defaults.stateCode);

  return (
    <section aria-labelledby="find-title" className="overflow-hidden">
      <Container className="grid gap-10 pb-16 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14 lg:pb-24 lg:pt-14">
        <div className="grid min-w-0 content-start gap-7 sm:gap-8">
          <div className="grid gap-3">
            <h1
              id="find-title"
              className="text-[36px] font-semibold leading-[1.04] tracking-[-0.03em] text-fg sm:text-[52px]"
            >
              {forAgent ? (
                <>
                  Find your <span className="mark-highlight">business</span>.
                </>
              ) : (
                <>
                  Find out <span className="mark-highlight">what&apos;s due</span>.
                </>
              )}
            </h1>
            <p className="max-w-[44ch] text-[17px] leading-relaxed text-muted sm:text-lg">
              {forAgent
                ? "We'll fill in your registered agent order from it. No account needed yet."
                : "Your deadline, the state fee and the official source, in about a minute. No account needed."}
            </p>
            {forAgent ? (
              <p className="text-sm text-muted">
                Here for the annual report instead?{" "}
                <Link href={defaults.stateCode ? `/annual-report/start?state=${defaults.stateCode}` : "/annual-report/start"} prefetch={false} className={textLinkClasses}>
                  Check your deadline
                </Link>
              </p>
            ) : null}
          </div>

          {one(sp.missing) === "1" ? (
            <Notice tone="info" role="status" title="Let's pick up where you left off">
              We couldn&apos;t find the details you entered earlier in this browser. Enter them again to continue.
            </Notice>
          ) : null}

          {formOnly ? (
            <div className="rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card sm:p-8">{lookupForm}</div>
          ) : (
            <>
              <div className="rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card sm:p-8">
                <RegistrySearch
                  search={searchRegistry}
                  select={selectRegistryEntity}
                  states={registryStates().map((s) => ({ code: s.code, name: s.name }))}
                  stateCode={defaults.stateCode}
                />
              </div>

              {searchFirst ? (
                <details className="group rounded-[var(--radius-surface)] border border-border bg-surface shadow-card">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-[15px] font-semibold text-fg transition-colors hover:text-accent sm:px-8 [&::-webkit-details-marker]:hidden">
                    Can&apos;t find your business? Enter its details instead
                    <CaretDown size={16} weight="bold" aria-hidden className="shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border p-5 sm:p-8">{lookupForm}</div>
                </details>
              ) : (
                <>
                  <div className="flex items-center gap-3 text-sm text-subtle" aria-hidden>
                    <span className="h-px flex-1 bg-border" />
                    State not listed, or business not found? Enter your details
                    <span className="h-px flex-1 bg-border" />
                  </div>
                  <div className="rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card sm:p-8">{lookupForm}</div>
                </>
              )}
            </>
          )}

          <p className="max-w-[62ch] text-sm leading-6 text-subtle">
            {site.disclaimer}
          </p>
        </div>

        <div className="relative max-lg:hidden lg:sticky lg:top-[92px] lg:self-start">
          <Photo
            photo="cafeLaptop"
            priority
            sizes="(min-width: 1024px) 42vw, 1px"
            className="aspect-[4/5] max-h-[calc(100dvh-8rem)] min-h-[34rem] w-full"
            focus="50% 28%"
          />
          {paRule && defaults.stateCode === "PA" ? (
            <div className="absolute inset-x-5 bottom-5 flex items-start gap-3 rounded-[var(--radius-surface)] bg-surface/95 p-4 shadow-lift backdrop-blur-sm">
              <SealCheck size={22} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
              <p className="text-[15px] leading-6 text-fg">
                <span className="font-semibold">Pennsylvania deadlines and fees come from the {agency}.</span>{" "}
                <span className="text-muted">Last checked {verifiedText(paRule.lastVerifiedAt)}.</span>
              </p>
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
