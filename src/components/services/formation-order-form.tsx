"use client";

import Link from "next/link";
import { useState } from "react";
import type { ActionMessageState } from "@/components/funnel/types";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { useSubmitAction } from "@/components/ui/use-submit-action";

/**
 * Formation order details: only what the provider needs to file, plus one contact. The state
 * and entity type were picked on the page above, so they ride along as hidden fields. The
 * registered agent add-on is never ticked for the customer.
 */
export function FormationOrderForm({
  action,
  stateCode,
  stateName,
  entityType,
  founderPackage = false,
  totalLabel,
  totalWithAgentLabel,
  agentRenewalLabel,
  prefill,
}: {
  action: (
    state: ActionMessageState,
    formData: FormData,
  ) => Promise<ActionMessageState>;
  stateCode: string;
  stateName: string;
  entityType: "llc" | "corporation";
  /** The non-US founder package: our agent is included (no choice), the EIN is part of it. */
  founderPackage?: boolean;
  totalLabel: string;
  /** Null when registered agent service can't be added here. */
  totalWithAgentLabel: string | null;
  agentRenewalLabel: string | null;
  prefill: { contactName: string; contactPhone: string };
}) {
  const [state, onSubmit, pending] = useSubmitAction(action);
  const [ticked, setWithAgent] = useState(false);
  const withAgent = founderPackage || ticked;
  const isLlc = entityType === "llc";
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <input type="hidden" name="stateCode" value={stateCode} />
      <input type="hidden" name="entityType" value={entityType} />
      {founderPackage ? <input type="hidden" name="package" value="founder" /> : null}
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-[16px] font-semibold text-fg">
          Your business
        </legend>
        <Field
          label="Business name"
          htmlFor="businessName"
          hint={
            isLlc
              ? 'Include "LLC" at the end. We check it is available before filing.'
              : 'Include "Inc." or "Corporation". We check it is available before filing.'
          }
        >
          <Input
            id="businessName"
            name="businessName"
            required
            maxLength={200}
            autoComplete="organization"
          />
        </Field>
        <Field
          label="Business street address"
          htmlFor="principalAddress"
          hint={founderPackage ? "Not a PO box. It can be outside the US." : "Not a PO box. Your home address is fine."}
        >
          <Input
            id="principalAddress"
            name="principalAddress"
            required
            maxLength={500}
            autoComplete="street-address"
          />
        </Field>
        <Field
          label={isLlc ? "Members (owners)" : "Directors"}
          htmlFor="owners"
          hint={founderPackage ? "Full name and home address for each, one per line, including country." : "Full name and address for each, one per line."}
        >
          <Textarea
            id="owners"
            name="owners"
            required
            maxLength={2000}
            rows={3}
          />
        </Field>
        {isLlc ? (
          <fieldset className="grid gap-2">
            <legend className="text-[15px] font-semibold text-fg">
              Who runs the LLC?
            </legend>
            <label className="flex items-center gap-3 text-[15px] text-fg">
              <input
                type="radio"
                name="management"
                value="member"
                defaultChecked
                className="size-5 accent-[var(--accent)]"
              />
              The members (most small LLCs)
            </label>
            <label className="flex items-center gap-3 text-[15px] text-fg">
              <input
                type="radio"
                name="management"
                value="manager"
                className="size-5 accent-[var(--accent)]"
              />
              One or more managers
            </label>
          </fieldset>
        ) : (
          <Field
            label="Authorized shares"
            htmlFor="authorizedShares"
            hint="How many shares the corporation may issue. 1,000 suits most small companies."
          >
            <Input
              id="authorizedShares"
              name="authorizedShares"
              type="number"
              inputMode="numeric"
              min={1}
              max={60000}
              step={1}
              required
              defaultValue={1000}
            />
          </Field>
        )}
      </fieldset>
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-[16px] font-semibold text-fg">
          Registered agent
        </legend>
        {founderPackage ? (
          <p className="rounded-[var(--radius-control)] border border-border bg-surface p-4 text-[15px] text-fg">
            Included: ours, in {stateName}{agentRenewalLabel ? ` (${agentRenewalLabel} a year after the first year)` : ""}.{" "}
            <span className="text-muted">Our address goes on the state record, not yours.</span>
          </p>
        ) : totalWithAgentLabel ? (
          <label className="flex items-start gap-3 rounded-[var(--radius-control)] border border-border bg-surface p-4 text-[15px] text-fg">
            <Checkbox name="addRegisteredAgent" checked={withAgent} onChange={(e) => setWithAgent(e.target.checked)} />
            <span>
              Use ours{agentRenewalLabel ? ` (${agentRenewalLabel} a year)` : ""}.{" "}
              <span className="text-muted">Optional. Or name your own agent below.</span>
            </span>
          </label>
        ) : null}
        {withAgent ? null : (
          <>
            <Field label="Agent's name" htmlFor="agentName" hint="A person or a registered agent company. You can be your own agent.">
              <Input id="agentName" name="agentName" required maxLength={200} />
            </Field>
            <Field label={`Agent's street address in ${stateName}`} htmlFor="agentAddress" hint="Not a PO box.">
              <Input id="agentAddress" name="agentAddress" required maxLength={500} />
            </Field>
          </>
        )}
      </fieldset>
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-[16px] font-semibold text-fg">
          Who should we contact?
        </legend>
        <Field label="Full name" htmlFor="contactName">
          <Input
            id="contactName"
            name="contactName"
            required
            maxLength={200}
            autoComplete="name"
            defaultValue={prefill.contactName}
          />
        </Field>
        <Field label="Phone" htmlFor="contactPhone">
          <Input
            id="contactPhone"
            name="contactPhone"
            type="tel"
            inputMode="tel"
            required
            maxLength={30}
            autoComplete="tel"
            defaultValue={prefill.contactPhone}
          />
        </Field>
      </fieldset>
      <label className="flex items-start gap-3 text-[15px] text-fg">
        <Checkbox name="acceptedTerms" required />
        <span>
          I agree to the{" "}
          <Link href="/legal/business-services" target="_blank" className="font-medium text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg">
            terms
          </Link>
          {withAgent && agentRenewalLabel ? ` and to yearly registered agent renewal at ${agentRenewalLabel} until I turn it off.` : "."}
        </span>
      </label>
      {state.error ? (
        <Notice tone="danger" role="alert" title="We couldn't continue">
          <p>{state.error}</p>
        </Notice>
      ) : null}
      <SubmitButton pending={pending}
        size="lg"
        pendingLabel="Opening secure checkout…"
        className="w-full"
      >
        Pay{" "}
        {founderPackage ? totalLabel : withAgent && totalWithAgentLabel ? totalWithAgentLabel : totalLabel}{" "}
        securely
      </SubmitButton>
    </form>
  );
}
