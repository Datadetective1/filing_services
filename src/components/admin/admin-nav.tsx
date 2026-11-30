"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  BellSimple,
  ClockCounterClockwise,
  CreditCard,
  EnvelopeSimple,
  IdentificationBadge,
  Coins,
  ListChecks,
  MegaphoneSimple,
  Plant,
  Scales,
  Storefront,
  SignOut,
  SunHorizon,
  Tag,
  Tray,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/components/ui/cn";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  /** Shown only to admins (operators would get a 404). */
  adminOnly?: boolean;
  /** One plain line on what the page is for, under the label in the sidebar. */
  hint: string;
}

/**
 * Grouped by how often the owner needs them: daily work first, the rarely used record pages
 * last. Every page keeps its address; only the grouping and the plain-language hints changed.
 */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Daily work",
    items: [
      { href: "/admin", label: "Today", icon: SunHorizon, hint: "What needs you right now" },
      { href: "/admin/queue", label: "Queue", icon: Tray, hint: "Annual reports we file ourselves" },
      { href: "/admin/registered-agent", label: "Registered agent", icon: IdentificationBadge, hint: "Agent, formation and $99 report orders" },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/admin/payments", label: "Payments", icon: CreditCard, hint: "Every charge, refund and failure" },
      { href: "/admin/pricing", label: "Pricing", icon: Tag, hint: "Our fees, and approving them" },
      { href: "/admin/economics", label: "Economics", icon: Coins, adminOnly: true, hint: "What we keep from each sale" },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/admin/acquisition", label: "Acquisition", icon: Plant, hint: "Visitors, ads and where customers come from" },
      { href: "/admin/outreach", label: "Outreach", icon: MegaphoneSimple, hint: "Business lists and mail campaigns. Sends nothing" },
      { href: "/admin/reminders", label: "Reminders", icon: BellSimple, hint: "Deadline emails the site sends customers" },
    ],
  },
  {
    label: "Behind the scenes",
    items: [
      { href: "/admin/notifications", label: "Emails", icon: EnvelopeSimple, hint: "A copy of every email the site sent" },
      { href: "/admin/rules", label: "State rules", icon: Scales, hint: "Each state's fees and deadlines. Read only" },
      { href: "/admin/audit", label: "Audit log", icon: ClockCounterClockwise, hint: "History of every change, for checking back" },
      { href: "/admin/owner-checks", label: "Owner checks", icon: ListChecks, adminOnly: true, hint: "Old checklist for filing WA, NV and UT ourselves" },
    ],
  },
];

const GROUPS = NAV_GROUPS;
const ITEMS = GROUPS.flatMap((g) => g.items);

/** The nav item that owns a path. Filing pages are opened from the queue. */
function sectionFor(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/admin") return "/admin";
  if (path.startsWith("/admin/filings/")) return "/admin/queue";
  // The detailed funnel is part of Acquisition now.
  if (path === "/admin/analytics" || path.startsWith("/admin/analytics/")) return "/admin/acquisition";
  return ITEMS.find((i) => i.href !== "/admin" && (path === i.href || path.startsWith(`${i.href}/`)))?.href ?? null;
}

const linkBase =
  "relative flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[var(--radius-control)] px-3 text-[14.5px] font-medium transition-colors";

/**
 * Console navigation. A vertical, grouped list in the ink sidebar on large screens;
 * a single sideways-scrolling row under the top bar on small ones. The current
 * page is marked with aria-current="page" (and "true" on the parent section of a
 * detail page, such as the queue while a filing is open).
 */
export function AdminNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname() ?? "";
  const section = sectionFor(pathname);
  const exact = pathname.replace(/\/+$/, "") || "/";
  const navRef = useRef<HTMLElement>(null);

  // On the scrolling phone row, bring the current item into view.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const active = nav.querySelector<HTMLElement>("[aria-current]");
    if (!active) return;
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollLeft = Math.max(0, left);
  }, [section]);

  return (
    <nav
      ref={navRef}
      aria-label="Operations"
      className="relative flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] lg:flex-1 lg:flex-col lg:gap-6 lg:overflow-visible lg:px-3 lg:pb-4 lg:pt-2"
    >
      {GROUPS.map((group) => (
        <div key={group.label} className="flex gap-1 lg:grid lg:gap-0.5">
          <p className="hidden px-3 pb-1.5 text-xs font-semibold text-ink-muted lg:block">{group.label}</p>
          <ul className="flex gap-1 lg:grid lg:gap-0.5">
            {group.items.filter((item) => isAdmin || !item.adminOnly).map((item) => {
              const active = section === item.href;
              const current = active ? (exact === item.href ? "page" : "true") : undefined;
              const ItemIcon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current}
                    className={cn(
                      linkBase,
                      active ? "bg-white/[0.09] text-ink-fg" : "text-ink-muted hover:bg-white/[0.05] hover:text-ink-fg",
                    )}
                  >
                    {active ? (
                      <span
                        aria-hidden
                        className="absolute inset-x-3 bottom-1 h-[3px] rounded-full bg-highlight lg:inset-x-auto lg:bottom-2.5 lg:left-0 lg:top-2.5 lg:h-auto lg:w-[3px]"
                      />
                    ) : null}
                    <ItemIcon size={18} weight={active ? "fill" : "regular"} aria-hidden className={cn("shrink-0 lg:self-start lg:mt-0.5", active ? "text-highlight" : undefined)} />
                    <span className="grid lg:py-1.5">
                      {item.label}
                      <span className="hidden whitespace-normal text-xs font-normal leading-snug text-ink-muted lg:block">{item.hint}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="flex lg:mt-auto lg:grid lg:gap-0.5 lg:border-t lg:border-white/10 lg:pt-4">
        <Link href="/dashboard" className={cn(linkBase, "text-ink-muted hover:bg-white/[0.05] hover:text-ink-fg")}>
          <Storefront size={18} aria-hidden />
          Customer view
        </Link>
        <form action="/auth/signout" method="post" className="flex">
          <button type="submit" className={cn(linkBase, "text-ink-muted hover:bg-white/[0.05] hover:text-ink-fg")}>
            <SignOut size={18} aria-hidden />
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}
