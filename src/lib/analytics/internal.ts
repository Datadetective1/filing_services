/**
 * Marks a browser as ours (staff testing the site), so the acquisition dashboard can leave
 * our own visits, checkouts and requests out of the real numbers. Set from the admin console;
 * the value carries no personal data.
 */
export const INTERNAL_COOKIE = "fw_internal";
export const INTERNAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 2;
