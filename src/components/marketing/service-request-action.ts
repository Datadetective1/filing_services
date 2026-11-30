"use server";

import { randomUUID } from "node:crypto";
import { site } from "@/config/site";
import { trackServer } from "@/lib/analytics/server";
import { getEmailProvider } from "@/lib/email/provider";
import { escapeHtml } from "@/lib/email/render";
import { formatCents } from "@/lib/domain/money";
import { getRaJurisdiction } from "@/lib/registered-agent/jurisdictions";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIpHash } from "@/lib/security/request";
import { MORE_SERVICES, requestFeeCents, validateServiceRequest } from "@/lib/services/more-services";

export type ServiceRequestState = { ok: true; email: string } | { ok: false; error: string } | undefined;

const ENTITY_LABEL: Record<string, string> = {
  llc: "LLC",
  corporation: "Corporation",
  nonprofit: "Nonprofit",
  other: "Other",
};

/**
 * Public request for a filing that is priced by request (amendments, foreign qualification and
 * the rest in more-services.ts). Validated, rate limited per hashed IP, then emailed to the
 * support inbox, where staff confirm the state fee and send the customer the exact total with a
 * payment link. Nothing is charged here and nothing is emailed to the address typed in the form,
 * so the form can't be used to send mail to strangers.
 */
export async function requestService(_: ServiceRequestState, formData: FormData): Promise<ServiceRequestState> {
  // Honeypot: real visitors never see or fill this field. Pretend success to bots.
  const hp = formData.get("fw_hp");
  if (typeof hp === "string" && hp.length > 0) return { ok: true, email: "" };

  const raw: Record<string, unknown> = {};
  for (const k of ["service", "stateCode", "entityType", "businessName", "email", "details", "noSsn"]) {
    const v = formData.get(k);
    if (typeof v === "string") raw[k] = v;
  }
  const parsed = validateServiceRequest(raw, (code) => getRaJurisdiction(code) !== undefined);
  if (!parsed.ok) return parsed;
  const r = parsed.value;

  let ip = "unknown";
  try {
    ip = (await clientIpHash()) ?? "unknown";
  } catch {
    ip = "unknown";
  }
  if (!(await rateLimit(`service_request:${ip}`, 5, 3600))) {
    return { ok: false, error: `Too many requests from here. Email ${site.supportEmail} and we'll help.` };
  }

  const def = MORE_SERVICES[r.service];
  const state = getRaJurisdiction(r.stateCode);
  const fee = formatCents(requestFeeCents(r), { trimZeros: true });
  const lines: [string, string][] = [
    ["Service", def.name + (r.noSsn ? " (no US SSN or ITIN)" : "")],
    ["Our fee", `${fee}${def.feeSuffix ? ` ${def.feeSuffix}` : ""}`],
    ["State", state?.name ?? r.stateCode],
    ...(r.entityType ? ([["Type", ENTITY_LABEL[r.entityType] ?? r.entityType]] as [string, string][]) : []),
    ["Business", r.businessName],
    ["Customer email", r.email],
    ["Details", r.details ?? "(none)"],
  ];
  const text = [
    `New ${def.name.toLowerCase()} request from the website.`,
    "",
    ...lines.map(([k, v]) => `${k}: ${v}`),
    "",
    "Next: confirm the state fee for this state and business type, then email the customer the exact total with a payment link. Order it with Registered Agents Inc. only after payment.",
  ].join("\n");
  const html = `<p>New ${escapeHtml(def.name.toLowerCase())} request from the website.</p><table cellpadding="4">${lines
    .map(([k, v]) => `<tr><td style="color:#6b7280;vertical-align:top">${escapeHtml(k)}</td><td>${escapeHtml(v).replace(/\n/g, "<br>")}</td></tr>`)
    .join("")}</table><p>Next: confirm the state fee for this state and business type, then email the customer the exact total with a payment link. Order it with Registered Agents Inc. only after payment.</p>`;

  try {
    await getEmailProvider().send({
      to: site.supportEmail,
      subject: `Request: ${def.name}, ${state?.name ?? r.stateCode}, ${r.businessName}`.slice(0, 200),
      text,
      html,
      idempotencyKey: `service_request:${randomUUID()}`,
    });
  } catch (e) {
    console.error("[service request] email failed", e instanceof Error ? e.message : e);
    return { ok: false, error: `We couldn't send that just now. Email ${site.supportEmail} and we'll take it from there.` };
  }
  // Counted on the acquisition dashboard with the visitor's source. No name or email is recorded.
  await trackServer("service_requested", {
    stateCode: r.stateCode,
    entityType: r.entityType ?? null,
    filingTypeCode: r.service,
    properties: { service: r.service, fee_cents: requestFeeCents(r) },
  });
  return { ok: true, email: r.email };
}
