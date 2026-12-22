import test from "node:test";
import assert from "node:assert/strict";

import type { AuthClaimSubject } from "../admin-auth-core.ts";
import { parseTvConfig } from "./tv-config.ts";
import { createTvPromotion, parseTvPromotionSettings } from "./tv-promotions.ts";
import { saveTvSettingsCore, type TvSettingRow } from "./tv-save-core.ts";

const ADMIN: AuthClaimSubject = { app_metadata: { role: "halfway_admin" } };
const PROMOTION = { ...createTvPromotion("p1"), title: "Soup" };
const CONFIGS = {
  "1": { template: "black", displayMode: "slideshow" },
  "2": { accent: "huge", displayMode: "both" },
  "3": { displayMode: "slideshow" },
};
const INPUT = { configs: CONFIGS, alternate: true, promotions: [PROMOTION] };

async function save(
  input: unknown,
  user: AuthClaimSubject | null = ADMIN,
  outcome: (rows: TvSettingRow[]) => number = (rows) => rows.length,
) {
  const writes: TvSettingRow[][] = [];
  const result = await saveTvSettingsCore({
    input,
    getUser: async () => user,
    write: async (rows) => {
      writes.push(rows);
      return outcome(rows);
    },
    now: () => new Date("2026-01-02T03:04:05Z"),
  });
  return { result, writes };
}

test("only a signed-in Halfway admin reaches the database", async () => {
  for (const user of [
    null,
    {},
    { app_metadata: { role: "staff" } },
    { user_metadata: { role: "halfway_admin" } },
  ]) {
    const { result, writes } = await save(INPUT, user);
    assert.equal(result.ok, false);
    assert.equal(writes.length, 0);
  }
});

test("an admin saves corrected settings for all TVs in one write", async () => {
  const { result, writes } = await save(INPUT);
  assert.ok(result.ok);
  assert.equal(result.configs["1"].template, "black");
  assert.equal(result.configs["2"].accent, "green");
  // Whatever is sent, TV 1 keeps the menu.
  assert.deepEqual(
    Object.values(result.configs).map(({ displayMode }) => displayMode),
    ["menu", "both", "slideshow"],
  );
  assert.equal(writes.length, 1);
  assert.deepEqual(
    writes[0].map((row) => row.key),
    ["tv_config:1", "tv_config:2", "tv_config:3", "tv_promotions"],
  );
  assert.equal(writes[0][0].updated_at, "2026-01-02T03:04:05.000Z");
  assert.deepEqual(parseTvConfig(writes[0][1].value, "2"), result.configs["2"]);
  assert.deepEqual(parseTvPromotionSettings(writes[0][3].value), {
    alternate: true,
    promotions: [PROMOTION],
  });
});

test("invalid or incomplete input is refused instead of resetting a TV", async () => {
  for (const input of [
    null,
    "black",
    [],
    undefined,
    {},
    { configs: CONFIGS },
    { ...INPUT, configs: { "1": {}, "2": {} } },
    { ...INPUT, configs: { ...CONFIGS, "3": [] } },
  ]) {
    const { result, writes } = await save(input);
    assert.equal(result.ok, false);
    assert.equal(writes.length, 0);
  }
});

test("a filtered, partial or failed write is reported as not saved", async () => {
  for (const stored of [0, 3]) {
    assert.equal((await save(INPUT, ADMIN, () => stored)).result.ok, false);
  }
  const failed = await save(INPUT, ADMIN, () => {
    throw new Error("secret database detail");
  });
  assert.ok(!failed.result.ok && !failed.result.error.includes("secret"));
});
