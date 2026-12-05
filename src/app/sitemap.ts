import type { MetadataRoute } from "next";
import { MORE_SERVICE_SLUGS, moreServicePath } from "@/lib/services/more-services";
import { absoluteUrl } from "@/config/site";
import { isStateVerified, listJurisdictions, RULES } from "@/lib/compliance/registry";
import { ENTITY_TYPE_SLUGS } from "@/lib/domain/types";
import { raJurisdictionsWithPublicFacts } from "@/lib/registered-agent/jurisdictions";
import { changeCheckedAt } from "@/lib/registered-agent/public-copy";
import { businessServicesIndexable, formationOpenStates } from "@/lib/registered-agent/sales";
import { formationStatePath } from "@/lib/seo/formation-pages";
import { pickableStates } from "@/lib/services/state-services";
import { LEGAL_LAST_UPDATED, LEGAL_PAGES } from "@/lib/seo/legal";
import { STATE_GUIDE_SETS } from "@/lib/seo/state-guides";
import { businessSearchPageStates } from "@/lib/seo/business-search";
import { BEST_OF_PATHS } from "@/lib/seo/best-of";
import { comparePath, COMPETITORS } from "@/lib/seo/compare";
import { STATE_ANSWERS } from "@/lib/seo/state-answers";
import { providerReportOpenStates } from "@/lib/registered-agent/provider-report";

/**
 * Only indexable pages. Unverified state pages are noindex and deliberately left out,
 * as are signed-in, admin, checkout and utility routes.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const verifiedRules = RULES.filter((r) => r.verificationStatus === "verified");
  const latest = verifiedRules.reduce<string | null>((max, r) => (!max || r.lastVerifiedAt > max ? r.lastVerifiedAt : max), null);
  const rulesUpdated = latest ? new Date(`${latest}T00:00:00Z`) : undefined;
  const verifiedStates = listJurisdictions().filter((j) => isStateVerified(j.code));

  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: rulesUpdated, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/annual-report"), lastModified: rulesUpdated, changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/annual-report/due-dates"), lastModified: rulesUpdated, changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/states"), lastModified: rulesUpdated, changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/pricing"), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/help"), changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/business-search"), changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/tools"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/tools/deadline-badge"), lastModified: rulesUpdated, changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/glossary"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/partners"), changeFrequency: "monthly", priority: 0.5 },
    ...businessSearchPageStates().map((s) => ({ url: absoluteUrl(s.path), changeFrequency: "monthly" as const, priority: 0.8 })),
  ];

  for (const j of verifiedStates) {
    const stateRules = verifiedRules.filter((r) => r.stateCode === j.code);
    const stateLatest = stateRules.reduce((max, r) => (r.lastVerifiedAt > max ? r.lastVerifiedAt : max), "");
    const lastModified = stateLatest ? new Date(`${stateLatest}T00:00:00Z`) : undefined;
    entries.push(
      { url: absoluteUrl(`/annual-report/${j.slug}`), lastModified, changeFrequency: "weekly", priority: 0.9 },
      { url: absoluteUrl(`/states/${j.slug}`), lastModified, changeFrequency: "monthly", priority: 0.6 },
      ...stateRules.map((r) => ({
        url: absoluteUrl(`/annual-report/${j.slug}/${ENTITY_TYPE_SLUGS[r.entityType]}`),
        lastModified: new Date(`${r.lastVerifiedAt}T00:00:00Z`),
        changeFrequency: "monthly" as const,
        priority: 0.8,
      })),
    );
  }

  // States without a full guide whose page still answers the search: a checked answer, or a
  // report our provider files there right now.
  const answered = new Set([...Object.keys(STATE_ANSWERS), ...providerReportOpenStates().map((s) => s.code)]);
  for (const j of listJurisdictions()) {
    if (isStateVerified(j.code) || !answered.has(j.code)) continue;
    const answer = STATE_ANSWERS[j.code];
    entries.push({
      url: absoluteUrl(`/annual-report/${j.slug}`),
      lastModified: answer ? new Date(`${answer.checked}T00:00:00Z`) : undefined,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  for (const set of STATE_GUIDE_SETS) {
    if (!verifiedStates.some((j) => j.code === set.stateCode)) continue;
    const checked = new Date(`${set.checked}T00:00:00Z`);
    for (const g of set.guides) {
      entries.push({ url: absoluteUrl(`/${set.slug}/${g.slug}`), lastModified: checked, changeFrequency: "monthly", priority: 0.8 });
    }
  }

  // Business services pages, only once they are launched (and indexable) on production.
  if (businessServicesIndexable()) {
    entries.push(
      { url: absoluteUrl("/business-services"), changeFrequency: "monthly", priority: 0.9 },
      ...MORE_SERVICE_SLUGS.map((slug) => ({ url: absoluteUrl(moreServicePath(slug)), changeFrequency: "monthly" as const, priority: 0.7 })),
      { url: absoluteUrl("/registered-agent"), changeFrequency: "monthly", priority: 0.9 },
      { url: absoluteUrl("/business-formation"), changeFrequency: "monthly", priority: 0.4 },
      { url: absoluteUrl("/us-llc-for-non-us-founders"), changeFrequency: "monthly", priority: 0.4 },
      { url: absoluteUrl("/services"), changeFrequency: "monthly", priority: 0.8 },
      { url: absoluteUrl("/compare"), changeFrequency: "monthly", priority: 0.6 },
      { url: absoluteUrl(BEST_OF_PATHS["annual-report"]), changeFrequency: "monthly", priority: 0.8 },
      { url: absoluteUrl(BEST_OF_PATHS["registered-agent"]), changeFrequency: "monthly", priority: 0.8 },
      ...COMPETITORS.map((c) => ({ url: absoluteUrl(comparePath(c)), changeFrequency: "monthly" as const, priority: 0.6 })),
      ...pickableStates().map((s) => ({ url: absoluteUrl(`/services/${s.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
      ...formationOpenStates().map((s) => ({ url: absoluteUrl(formationStatePath(s.slug)), changeFrequency: "monthly" as const, priority: 0.7 })),
      ...raJurisdictionsWithPublicFacts().flatMap((j) => {
        const checked = changeCheckedAt(j);
        const lastModified = checked ? new Date(`${checked}T00:00:00Z`) : undefined;
        return [
          { url: absoluteUrl(`/registered-agent/${j.slug}`), lastModified, changeFrequency: "monthly" as const, priority: 0.7 },
          { url: absoluteUrl(`/registered-agent/${j.slug}/change`), lastModified, changeFrequency: "monthly" as const, priority: 0.6 },
        ];
      }),
    );
  }

  const legalUpdated = new Date(`${LEGAL_LAST_UPDATED}T00:00:00Z`);
  for (const page of LEGAL_PAGES) {
    entries.push({ url: absoluteUrl(page.path), lastModified: legalUpdated, changeFrequency: "yearly", priority: 0.2 });
  }

  return entries;
}
