import { NextResponse, type NextRequest } from "next/server";
import { getJurisdiction } from "@/lib/compliance/registry";
import { businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { raChoosePath, raPathFrom } from "@/lib/registered-agent/start-path";
import { getCurrentUser } from "@/lib/auth/session";
import { setServiceIntent } from "@/lib/services/intent";
import { trackServer } from "@/lib/analytics/server";

export const dynamic = "force-dynamic";

/**
 * "Get a registered agent" from a public page. The visitor says first whether the business
 * already exists or is still being formed (?for=existing or ?for=new):
 * - existing: remember why they came and open the business lookup in their state. After the
 *   lookup (and signup if needed) they land on the registered agent order, business filled in.
 * - new: there is nothing to look up. A new visitor creates an account first, a signed-in one
 *   goes straight to the new-business order, with their state chosen.
 * - not said yet (a plain "Get started" link): ask the question first.
 */
export async function GET(request: NextRequest) {
  const url = new URL("/find", request.url);
  if (!businessServicesPagesEnabled()) return NextResponse.redirect(url);
  // A router prefetch must not set the cookie or record a choice: only a real visit does.
  if (request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch") return new NextResponse(null, { status: 204 });
  const raw = request.nextUrl.searchParams.get("state")?.toUpperCase() ?? "";
  const state = /^[A-Z]{2}$/.test(raw) && getJurisdiction(raw) ? raw : "";
  const path = raPathFrom(request.nextUrl.searchParams.get("for"));
  if (!path) return NextResponse.redirect(new URL(raChoosePath(state), request.url));

  const user = await getCurrentUser().catch(() => null);
  // Recorded on the existing CTA event, so no database change is needed. properties.ra_path
  // tells these apart from the browser's own click events.
  await trackServer("filing_cta_clicked", {
    userId: user?.id ?? null,
    path: "/registered-agent/start",
    stateCode: state || null,
    properties: { ra_path: path, source: "server" },
  });
  await setServiceIntent("registered_agent");

  if (path === "new") {
    const order = state ? `/dashboard/services/new-business?state=${state}` : "/dashboard/services/new-business";
    const dest = user ? order : `/signup?next=${encodeURIComponent(order)}`;
    return NextResponse.redirect(new URL(dest, request.url));
  }
  if (state) url.searchParams.set("state", state);
  return NextResponse.redirect(url);
}
