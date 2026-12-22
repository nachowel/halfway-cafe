import test from "node:test";
import assert from "node:assert/strict";

import {
  TV_SCREEN_IDS,
  applyOrder,
  defaultTvConfig,
  isTvScreenId,
  moveKey,
  normalizeTvConfig,
  parseTvConfig,
  tvConfigKey,
} from "./tv-config.ts";

test("each TV has its own key and no category starts on two TVs", () => {
  assert.equal(new Set(TV_SCREEN_IDS.map(tvConfigKey)).size, 3);
  const slugs = TV_SCREEN_IDS.flatMap((screen) => defaultTvConfig(screen).categorySlugs);
  assert.equal(slugs.length, 11);
  assert.equal(new Set(slugs).size, 11);
  assert.ok(isTvScreenId("3"));
  for (const value of ["0", "4", "main", 1, null, "toString"]) assert.ok(!isTvScreenId(value));
});

test("missing or broken settings fall back to that TV's own default", () => {
  for (const screen of TV_SCREEN_IDS) {
    for (const value of [null, undefined, "", "{broken", "null"]) {
      assert.deepEqual(parseTvConfig(value, screen), defaultTvConfig(screen));
    }
  }
});

test("valid settings are kept and unsafe values are corrected", () => {
  assert.deepEqual(
    normalizeTvConfig(
      {
        categorySlugs: ["drinks", "drinks", 4, "", "x".repeat(101)],
        hiddenItemIds: "tea",
        template: "black",
        accent: "url(evil)",
        showLogo: false,
        showDescriptions: "no",
        unknown: true,
      },
      "1",
    ),
    {
      ...defaultTvConfig("1"),
      categorySlugs: ["drinks"],
      template: "black",
      showLogo: false,
    },
  );
});

test("settings survive being stored and read back", () => {
  const config = normalizeTvConfig(
    { itemOrder: ["b", "a"], categorySlugs: [], showPhotoCards: true },
    "2",
  );
  assert.deepEqual(parseTvConfig(JSON.stringify(config), "2"), config);
});

test("ordering puts listed entries first and moves stop at the ends", () => {
  const letters = (order: string[]) => applyOrder(["a", "b", "c", "d"], (key) => key, order);
  assert.deepEqual(letters(["c", "gone", "a"]), ["c", "a", "b", "d"]);
  assert.deepEqual(letters([]), ["a", "b", "c", "d"]);

  assert.deepEqual(moveKey(["a", "b", "c"], "c", -1), ["a", "c", "b"]);
  assert.deepEqual(moveKey(["a", "b"], "a", -1), ["a", "b"]);
  assert.deepEqual(moveKey(["a", "b"], "b", 1), ["a", "b"]);
  assert.deepEqual(moveKey(["a", "b"], "gone", 1), ["a", "b"]);
});
