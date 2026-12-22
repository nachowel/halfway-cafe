import test from "node:test";
import assert from "node:assert/strict";

import type { AuthClaimSubject } from "../admin-auth-core.ts";
import { TV_CONFIG_KEY, parseTvConfig } from "./tv-config.ts";
import { saveTvConfigCore, type TvSettingRow } from "./tv-save-core.ts";

const ADMIN: AuthClaimSubject = { app_metadata: { role: "halfway_admin" } };

async function save(
  input: unknown,
  user: AuthClaimSubject | null = ADMIN,
  outcome: () => boolean = () => true,
) {
  const rows: TvSettingRow[] = [];
  const result = await saveTvConfigCore({
    input,
    getUser: async () => user,
    write: async (row) => {
      rows.push(row);
      return outcome();
    },
    now: () => new Date("2026-01-02T03:04:05Z"),
  });
  return { result, rows };
}

test("only a signed-in Halfway admin reaches the database", async () => {
  for (const user of [
    null,
    {},
    { app_metadata: { role: "staff" } },
    { user_metadata: { role: "halfway_admin" } },
  ]) {
    const { result, rows } = await save({ template: "dark" }, user);
    assert.equal(result.ok, false);
    assert.equal(rows.length, 0);
  }
});

test("an admin saves corrected settings to the TV key only", async () => {
  const { result, rows } = await save({ template: "dark", itemSize: "huge" });
  assert.ok(result.ok);
  assert.equal(result.config.template, "dark");
  assert.equal(result.config.itemSize, "m");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, TV_CONFIG_KEY);
  assert.equal(rows[0].updated_at, "2026-01-02T03:04:05.000Z");
  assert.deepEqual(parseTvConfig(rows[0].value), result.config);
});

test("invalid input is refused instead of resetting the TV to defaults", async () => {
  for (const input of [null, "dark", [], undefined]) {
    const { result, rows } = await save(input);
    assert.equal(result.ok, false);
    assert.equal(rows.length, 0);
  }
});

test("a filtered or failed write is reported as not saved", async () => {
  assert.equal((await save({}, ADMIN, () => false)).result.ok, false);
  const failed = await save({}, ADMIN, () => {
    throw new Error("secret database detail");
  });
  assert.ok(!failed.result.ok && !failed.result.error.includes("secret"));
});
