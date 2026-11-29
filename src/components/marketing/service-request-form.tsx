"use client";

import { CheckCircle } from "@phosphor-icons/react";
import { useActionState } from "react";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import type { MoreServiceSlug } from "@/lib/services/more-services";
import { requestService, type ServiceRequestState } from "./service-request-action";

/**
 * The order form for a filing priced by request. Four fields, no account: we confirm the
 * state's fee and email the exact total with a payment link.
 */
export function ServiceRequestForm({
  service,
  serviceName,
  states,
  initialState = "",
  asksEntity,
  hasNoSsnOption,
  detailsLabel,
}: {
  service: MoreServiceSlug;
  serviceName: string;
  states: { code: string; name: string }[];
  initialState?: string;
  asksEntity: boolean;
  hasNoSsnOption: boolean;
  detailsLabel: string;
}) {
  const [state, action] = useActionState<ServiceRequestState, FormData>(requestService, undefined);

  if (state?.ok) {
    return (
      <div role="status" className="flex gap-3 rounded-[var(--radius-surface)] border border-accent/25 bg-accent-soft px-4 py-4">
        <CheckCircle size={22} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
        <div className="text-[15px]">
          <p className="font-semibold text-fg">Got it. Your request is in.</p>
          <p className="mt-1 text-muted">
            We&apos;ll confirm the state&apos;s fee and email {state.email || "you"} the exact total with a secure payment link. Nothing is
            charged until you pay it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="service" value={service} />
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${service}-fw-hp`}>Leave this field empty</label>
        <input id={`${service}-fw-hp`} name="fw_hp" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {state?.ok === false ? (
        <Notice tone="danger" role="alert">
          {state.error}
        </Notice>
      ) : null}
      <div className={`grid gap-4 ${asksEntity ? "sm:grid-cols-2" : ""}`}>
        <div className="grid gap-2">
          <Label htmlFor={`${service}-state`}>State</Label>
          <Select id={`${service}-state`} name="stateCode" defaultValue={initialState} required>
            <option value="" disabled>
              Choose a state
            </option>
            {states.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
        {asksEntity ? (
          <div className="grid gap-2">
            <Label htmlFor={`${service}-entity`}>Type of business</Label>
            <Select id={`${service}-entity`} name="entityType" defaultValue="" required>
              <option value="" disabled>
                Choose one
              </option>
              <option value="llc">LLC</option>
              <option value="corporation">Corporation</option>
              <option value="nonprofit">Nonprofit</option>
              <option value="other">Something else</option>
            </Select>
          </div>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${service}-name`}>Business name</Label>
        <Input id={`${service}-name`} name="businessName" autoComplete="organization" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${service}-email`}>Your email</Label>
        <Input id={`${service}-email`} name="email" type="email" autoComplete="email" inputMode="email" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${service}-details`}>
          {detailsLabel} <span className="font-normal text-muted">(optional)</span>
        </Label>
        <Textarea id={`${service}-details`} name="details" maxLength={2000} />
      </div>
      {hasNoSsnOption ? (
        <label className="flex items-start gap-3 text-[15px] text-fg">
          <Checkbox name="noSsn" className="mt-0.5" />
          The owner doesn&apos;t have a US Social Security number or ITIN
        </label>
      ) : null}
      <SubmitButton size="lg" pendingLabel="Sending..." className="w-full sm:w-auto sm:justify-self-start">
        Request {serviceName.toLowerCase()}
      </SubmitButton>
      <p className="text-sm text-muted">We email you the exact total first. You pay only if it looks right.</p>
    </form>
  );
}
