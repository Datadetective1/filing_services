/**
 * The non-US founder package: a new LLC formed, our registered agent for the first year and an
 * EIN for an owner without a US Social Security number or ITIN, for one service price plus the
 * state's formation fee. It is the formation checkout with the agent always on and an EIN line
 * priced by its own service_prices variant, so the three service lines add up to the package
 * price (formation + agent + EIN = $299 at launch). After the first year only the agent renews,
 * at its normal yearly price.
 *
 * LLCs only, and only in these states: the ones non-US founders search for most, where formation
 * and registered agent sales are both open. A state drops off by itself when either closes.
 */

/** service_prices.price_variant of the EIN line inside the package. */
export const FOUNDER_PACKAGE_VARIANT = "founder_package";

export const FOUNDER_PACKAGE_STATES = ["WY", "NM", "MT"] as const;

/** Public page for the package. */
export const FOUNDER_PACKAGE_PATH = "/us-llc-for-non-us-founders";

/** Value of the formation page's `package` query parameter and form field. */
export const FOUNDER_PACKAGE_PARAM = "founder";

export function isFounderPackageState(code: string): boolean {
  return (FOUNDER_PACKAGE_STATES as readonly string[]).includes(code.toUpperCase());
}

/** Where the package's "Start" button goes: the formation order page with the package on. */
export function founderPackageStartPath(stateCode: string): string {
  return `/dashboard/services/formation?state=${stateCode.toUpperCase()}&type=llc&package=${FOUNDER_PACKAGE_PARAM}`;
}
