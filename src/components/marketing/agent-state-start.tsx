"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/field";
import { track } from "@/lib/analytics/client";

/**
 * Top-of-page start for registered agent service: pick the state, then say whether the business
 * already exists or is being formed. Each choice is its own submit button (?for=existing or
 * ?for=new), so nobody still forming an LLC is sent to look up a business that doesn't exist yet.
 * A plain GET form to /registered-agent/start, so it works without JavaScript too.
 */
export function AgentStateStart({ states }: { states: { code: string; name: string }[] }) {
  const [state, setState] = useState("");
  return (
    <form
      action="/registered-agent/start"
      method="get"
      className="grid max-w-xl gap-4"
      onSubmit={() => track("filing_cta_clicked", state ? { stateCode: state } : {})}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="ra-start-state">Your business&apos;s state</Label>
        <Select id="ra-start-state" name="state" required value={state} onChange={(e) => setState(e.target.value)}>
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
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-fg">Already have a business, or starting one?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="submit" name="for" value="existing" className={buttonClasses("primary", "lg")}>
            I already have a business
          </button>
          <button type="submit" name="for" value="new" className={buttonClasses("primary", "lg")}>
            I&apos;m starting a business
          </button>
        </div>
      </fieldset>
    </form>
  );
}
