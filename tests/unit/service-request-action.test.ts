import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn<(email: unknown) => Promise<{ id: string }>>(async () => ({ id: "x" }));
const rateLimit = vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true);
vi.mock("@/lib/email/provider", () => ({ getEmailProvider: () => ({ name: "outbox", send }) }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimit: (...a: unknown[]) => rateLimit(...a) }));
vi.mock("@/lib/security/request", () => ({ clientIpHash: async () => "iphash" }));

const { requestService } = await import("@/components/marketing/service-request-action");

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

const good = { service: "foreign-qualification", stateCode: "TX", entityType: "llc", businessName: "Lone Star Bakery LLC", email: "owner@example.com", details: "Expanding to Oklahoma" };

describe("requestService", () => {
  beforeEach(() => {
    send.mockClear();
    rateLimit.mockClear();
    rateLimit.mockResolvedValue(true);
  });

  it("emails the request to the support inbox only, with the fee and the state", async () => {
    const r = await requestService(undefined, form(good));
    expect(r).toEqual({ ok: true, email: "owner@example.com" });
    expect(send).toHaveBeenCalledTimes(1);
    const email = send.mock.calls[0][0] as { to: string; subject: string; text: string; html: string };
    expect(email.to).toBe("support@getfilewell.com");
    expect(email.subject).toContain("Foreign qualification, Texas, Lone Star Bakery LLC");
    expect(email.text).toContain("Our fee: $99 + state fee");
    expect(email.text).toContain("Customer email: owner@example.com");
  });

  it("escapes what the visitor typed in the HTML copy", async () => {
    await requestService(undefined, form({ ...good, details: "<script>x</script>" }));
    const email = send.mock.calls[0][0] as { html: string };
    expect(email.html).not.toContain("<script>");
  });

  it("sends nothing for a bot or an invalid request", async () => {
    expect(await requestService(undefined, form({ ...good, fw_hp: "spam" }))).toEqual({ ok: true, email: "" });
    expect((await requestService(undefined, form({ ...good, email: "nope" })))?.ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    rateLimit.mockResolvedValue(false);
    const r = await requestService(undefined, form(good));
    expect(r?.ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("says so when the email can't be sent", async () => {
    send.mockRejectedValueOnce(new Error("down"));
    const r = await requestService(undefined, form(good));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("support@getfilewell.com") });
  });
});
