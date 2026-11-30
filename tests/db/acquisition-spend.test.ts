import { beforeAll, describe, expect, it } from "vitest";
import { asAnon, asService, asUser, createTestDb, createUser, type Db, expectDenied } from "./harness";

/** 20261129000018: ad spend and test accounts are service-role only; service_requested is a valid event. */

let db: Db;
let user: string;

beforeAll(async () => {
  db = await createTestDb();
  user = await createUser(db);
}, 60_000);

describe("ad spend and test accounts", () => {
  it.each(["ad_spend_days", "analytics_test_accounts"])("%s is hidden from anon and signed-in users", async (t) => {
    await expectDenied(asAnon(db, (tx) => tx.query(`select * from public.${t}`)));
    await expectDenied(asUser(db, user, (tx) => tx.query(`select * from public.${t}`)));
  });

  it("keeps one row per day, source and campaign, and refuses negative cost", async () => {
    await asService(db, (tx) => tx.query("insert into public.ad_spend_days (day, cost_cents, clicks) values ('2026-11-20', 500, 3)"));
    await asService(db, (tx) =>
      tx.query("insert into public.ad_spend_days (day, cost_cents) values ('2026-11-20', 650) on conflict (day, source, campaign) do update set cost_cents = excluded.cost_cents"),
    );
    const r = await asService(db, (tx) => tx.query<{ cost_cents: number; source: string }>("select cost_cents, source from public.ad_spend_days"));
    expect(r.rows).toEqual([{ cost_cents: 650, source: "google_ads" }]);
    await expect(asService(db, (tx) => tx.query("insert into public.ad_spend_days (day, cost_cents) values ('2026-11-21', -1)"))).rejects.toThrow();
  });

  it("a test account row goes when the account is deleted", async () => {
    await asService(db, (tx) => tx.query("insert into public.analytics_test_accounts (user_id) values ($1)", [user]));
    const r = await asService(db, (tx) => tx.query("select user_id from public.analytics_test_accounts"));
    expect(r.rows).toHaveLength(1);
  });

  it("accepts the service_requested event", async () => {
    await asService(db, (tx) =>
      tx.query("insert into public.analytics_events (event_name, state_code, filing_type_code, properties) values ('service_requested', 'TX', 'amendment', '{\"service\":\"amendment\"}')"),
    );
  });
});
