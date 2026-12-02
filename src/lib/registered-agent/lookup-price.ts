import { formatCents } from "@/lib/domain/money";

/** The state's change-of-agent fee for the two entity types most visitors have, in cents (null: not verified). */
export interface ChangeFees {
  llc: number | null;
  corporation: number | null;
}

const money = (cents: number) => formatCents(cents, { trimZeros: true });

/**
 * The price shown on the business lookup to a visitor who came for a registered agent and
 * already has a business, so the change of agent is part of the order. The state's own fee
 * is passed through at cost and differs by state (and sometimes by entity type), so it is
 * named exactly where we know it and never called "included" when the state charges one.
 */
export function agentLookupPriceLines(input: {
  priceCents: number;
  stateName: string | null;
  fees: ChangeFees | null;
  entityType: string | null;
}): string[] {
  const lines = [`Registered agent: ${money(input.priceCents)} a year, the same price at renewal.`];
  const state = input.stateName;
  if (!state) return lines;

  const fees = input.fees;
  const forType =
    input.entityType === "llc" ? fees?.llc : input.entityType === "corporation" ? fees?.corporation : undefined;
  const known = [fees?.llc, fees?.corporation].filter((f): f is number => typeof f === "number");

  let fee: string;
  if (typeof forType === "number") {
    fee = forType === 0 ? `${state} charges no fee for it.` : `${state}'s fee is ${money(forType)}, added at checkout.`;
  } else if (input.entityType && input.entityType !== "llc" && input.entityType !== "corporation") {
    fee = `${state}'s fee, if any, is shown before you pay.`;
  } else if (known.length === 2 && known[0] === known[1]) {
    fee = known[0] === 0 ? `${state} charges no fee for it.` : `${state}'s fee is ${money(known[0])}, added at checkout.`;
  } else if (known.length === 2) {
    fee = `${state}'s fee is ${money(fees!.llc!)} for an LLC or ${money(fees!.corporation!)} for a corporation, added at checkout.`;
  } else {
    fee = `${state}'s fee, if any, is shown before you pay.`;
  }
  lines.push(`We file the change of agent with ${state} for you. ${fee}`);
  return lines;
}
