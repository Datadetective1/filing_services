import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { formatCents } from "@/lib/domain/money";
import { moreServicePath, moreServices } from "@/lib/services/more-services";

/**
 * Every filing we take by request, as compact cards with our fee. Shared by the home page,
 * pricing, the all-services page and each state's page (which passes its state so the form
 * opens with it chosen).
 */
export function MoreServicesGrid({ stateCode, className = "" }: { stateCode?: string; className?: string }) {
  const query = stateCode ? `?state=${encodeURIComponent(stateCode)}` : "";
  return (
    <ul className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${className}`} aria-label="More filings we handle">
      {moreServices().map((s) => (
        <li key={s.slug} className="grid">
          <Link
            href={`${moreServicePath(s.slug)}${query}`}
            prefetch={false}
            className="group relative grid content-start gap-2 overflow-hidden rounded-[var(--radius-surface)] border border-border bg-surface p-5 shadow-card transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-[radial-gradient(circle,rgb(242_178_58/0.22),transparent_70%)] opacity-0 transition-opacity group-hover:opacity-100"
            />
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[17px] font-semibold text-fg group-hover:text-accent">{s.name}</span>
              <span className="tnum shrink-0 font-display text-lg font-semibold text-fg">{formatCents(s.feeCents, { trimZeros: true })}</span>
            </span>
            <span className="text-[15px] leading-6 text-muted">{s.short}</span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
              {s.feeSuffix ? `Our fee ${s.feeSuffix}` : "No government fee"}
              <ArrowRight size={14} weight="bold" aria-hidden className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
