/** Which kind of business a registered agent visitor said they have. */
export type RaPath = "existing" | "new";

export function raPathFrom(value: string | null | undefined): RaPath | null {
  return value === "existing" || value === "new" ? value : null;
}

/** The registered agent start link for one choice, keeping the state when there is one. */
export function raStartHref(path: RaPath, state?: string | null): string {
  return state ? `/registered-agent/start?for=${path}&state=${state}` : `/registered-agent/start?for=${path}`;
}

/** Where the "Already have a business, or starting one?" question lives, keeping the state. */
export function raChoosePath(state?: string | null): string {
  return state ? `/registered-agent/start/choose?state=${state}` : "/registered-agent/start/choose";
}
