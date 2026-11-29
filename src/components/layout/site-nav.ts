/** Public navigation, shared by the desktop header, the mobile menu and the footer. */
export const SITE_NAV = [
  { href: "/annual-report", label: "Annual reports" },
  { href: "/states", label: "States" },
  { href: "/pricing", label: "Pricing" },
  { href: "/help", label: "Help" },
] as const;

export type NavItem = { href: string; label: string };

const REGISTERED_AGENT_NAV: NavItem = { href: "/registered-agent", label: "Registered agent" };
const FORMATION_NAV: NavItem = { href: "/business-formation", label: "Start a business" };
const ALL_SERVICES_NAV: NavItem = { href: "/business-services", label: "All services" };

/**
 * The main navigation, led by all services and the registered agent page once the
 * business services pages are live, and formation after it once a state is open for it. Computed on the server (the switch is a server env var)
 * and passed to the mobile menu as a prop.
 */
export function siteNav(businessServicesPages: boolean, formationOpen = false): NavItem[] {
  if (!businessServicesPages) return [...SITE_NAV];
  // Every service, nationwide, comes first; the state list stays reachable from the footer and each page.
  return [
    ALL_SERVICES_NAV,
    REGISTERED_AGENT_NAV,
    ...(formationOpen ? [FORMATION_NAV] : []),
    SITE_NAV[0],
    ...SITE_NAV.slice(2),
  ];
}
