"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import type { ActionState } from "@/components/admin/action-state";
import { INTERNAL_COOKIE, INTERNAL_COOKIE_MAX_AGE } from "@/lib/analytics/internal";
import { audit } from "@/lib/audit";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/domain/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { actionError, fail, ok, parseForm } from "../_lib/action-helpers";

/**
 * Dashboard bookkeeping: what ads cost, and which accounts and browsers are ours. None of
 * these actions contacts anyone or changes anything a customer sees.
 */

const MISSING_TABLE = /relation .* does not exist|schema cache|could not find the table/i;
const NOT_READY = "This needs the database update that comes with this change. It runs when the change is deployed.";

const wholeNumber = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0), `${label} must be a whole number`);

/**
 * Record what an ad source cost on one day (from the ad account's own report). Saving the same
 * day again replaces it, so re-entering a corrected figure is safe.
 */
export async function recordAdSpendAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = parseForm(
    z.object({
      day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the day the spend was for"),
      source: z.enum(["google_ads"]).default("google_ads"),
      cost: z
        .string()
        .trim()
        .regex(/^\$?\d{1,6}(\.\d{1,2})?$/, "Enter the cost in dollars, like 4.87"),
      clicks: wholeNumber("Clicks"),
      impressions: wholeNumber("Impressions"),
    }),
    formData,
  );
  if (!parsed.ok) return fail(parsed.error);
  const d = parsed.data;
  if (d.day > todayInTimeZone("America/Chicago")) return fail("That day hasn't happened yet.");
  const costCents = Math.round(Number(d.cost.replace("$", "")) * 100);
  try {
    const { error } = await createAdminClient()
      .from("ad_spend_days")
      .upsert(
        {
          day: d.day,
          source: d.source,
          campaign: "",
          cost_cents: costCents,
          clicks: d.clicks,
          impressions: d.impressions,
          recorded_by: admin.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "day,source,campaign" },
      );
    if (error) return fail(MISSING_TABLE.test(error.message) ? NOT_READY : error.message);
    await audit({
      actorUserId: admin.id,
      actorType: "staff",
      action: "acquisition.ad_spend_recorded",
      entityType: "ad_spend_day",
      entityId: `${d.day}:${d.source}`,
      after: { cost_cents: costCents, clicks: d.clicks, impressions: d.impressions },
    });
    revalidatePath("/admin/acquisition");
    return ok(`Saved ${d.day}: $${(costCents / 100).toFixed(2)}.`);
  } catch (e) {
    return actionError(e);
  }
}

/** Mark an account as ours (a test), or not, so its activity leaves the real numbers. */
export async function setTestAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = parseForm(z.object({ userId: z.uuid(), test: z.enum(["yes", "no"]) }), formData);
  if (!parsed.ok) return fail(parsed.error);
  const { userId, test } = parsed.data;
  try {
    const table = createAdminClient().from("analytics_test_accounts");
    const { error } =
      test === "yes"
        ? await table.upsert({ user_id: userId, marked_by: admin.id }, { onConflict: "user_id", ignoreDuplicates: true })
        : await table.delete().eq("user_id", userId);
    if (error) return fail(MISSING_TABLE.test(error.message) ? NOT_READY : error.message);
    await audit({
      actorUserId: admin.id,
      actorType: "staff",
      action: test === "yes" ? "acquisition.test_account_marked" : "acquisition.test_account_unmarked",
      entityType: "user",
      entityId: userId,
    });
    revalidatePath("/admin/acquisition");
    return ok(test === "yes" ? "Marked as our test. Its visits and orders are left out of the numbers." : "Counted as a real customer again.");
  } catch (e) {
    return actionError(e);
  }
}

/**
 * Mark the browser in use as ours. From then on its visits, checkouts and requests are kept but
 * left out of the dashboard's real numbers. Do it once on each phone and computer we test from.
 */
export async function markThisBrowserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const on = formData.get("on") !== "no";
  const jar = await cookies();
  if (on) jar.set(INTERNAL_COOKIE, "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: INTERNAL_COOKIE_MAX_AGE });
  else jar.delete(INTERNAL_COOKIE);
  await audit({
    actorUserId: staff.id,
    actorType: "staff",
    action: on ? "acquisition.browser_marked_internal" : "acquisition.browser_unmarked_internal",
    entityType: "browser",
    entityId: null,
  });
  revalidatePath("/admin/acquisition");
  return ok(on ? "This browser is marked as ours. Its visits and orders won't count as customers." : "This browser counts as a visitor again.");
}
