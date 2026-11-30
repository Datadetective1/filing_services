import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { raChoosePath, raPathFrom, raStartHref } from "@/lib/registered-agent/start-path";

/**
 * "Get started" for a registered agent asks "Already have a business, or starting one?" so a
 * founder still forming an LLC is never sent to look up a business that doesn't exist yet.
 */
describe("registered agent start choice", () => {
  it("only knows the two answers", () => {
    expect(raPathFrom("existing")).toBe("existing");
    expect(raPathFrom("new")).toBe("new");
    expect(raPathFrom("")).toBeNull();
    expect(raPathFrom(null)).toBeNull();
    expect(raPathFrom("NEW")).toBeNull();
  });

  it("keeps the state on every link", () => {
    expect(raStartHref("existing", "MT")).toBe("/registered-agent/start?for=existing&state=MT");
    expect(raStartHref("new", "KY")).toBe("/registered-agent/start?for=new&state=KY");
    expect(raStartHref("new")).toBe("/registered-agent/start?for=new");
    expect(raChoosePath("WY")).toBe("/registered-agent/start/choose?state=WY");
    expect(raChoosePath("")).toBe("/registered-agent/start/choose");
  });

  const src = (p: string) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

  it("the state picker on /registered-agent offers both answers as its submit buttons", () => {
    const s = src("components/marketing/agent-state-start.tsx");
    expect(s).toContain('name="for" value="existing"');
    expect(s).toContain('name="for" value="new"');
    expect(s).toContain("Already have a business, or starting one?");
  });

  it("each state page sends both cards straight to their own path", () => {
    const s = src("app/(marketing)/registered-agent/[state]/page.tsx");
    expect(s).toContain('raStartHref("existing", j.code)');
    expect(s).toContain('raStartHref("new", j.code)');
  });

  it("the question page links both answers with the state kept and is not indexed", () => {
    const s = src("app/(marketing)/registered-agent/start/choose/page.tsx");
    expect(s).toContain('raStartHref("existing", state)');
    expect(s).toContain('raStartHref("new", state)');
    expect(s).toContain("index: false");
  });
});
