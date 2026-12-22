import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TV_CONFIG,
  applyOrder,
  moveKey,
  normalizeTvConfig,
  parseTvConfig,
} from "./tv-config.ts";

test("missing or broken settings fall back to the default board", () => {
  assert.equal(DEFAULT_TV_CONFIG.showDescriptions, true);
  assert.deepEqual(parseTvConfig(null), DEFAULT_TV_CONFIG);
  assert.deepEqual(parseTvConfig("{broken"), DEFAULT_TV_CONFIG);
  assert.deepEqual(parseTvConfig("null"), DEFAULT_TV_CONFIG);
});

test("valid settings are kept and unsafe values are corrected", () => {
  assert.deepEqual(
    normalizeTvConfig({
      categorySlugs: ["drinks", "drinks", 4, "", "x".repeat(101)],
      hiddenItemIds: "tea",
      template: "dark",
      accent: "url(evil)",
      headingSize: "l",
      showQr: false,
      showDescriptions: "no",
      unknown: true,
    }),
    {
      ...DEFAULT_TV_CONFIG,
      categorySlugs: ["drinks"],
      template: "dark",
      headingSize: "l",
      showQr: false,
    },
  );
});

test("settings survive being stored and read back", () => {
  const config = normalizeTvConfig({ itemOrder: ["b", "a"], categorySlugs: [], itemSize: "l" });
  assert.deepEqual(parseTvConfig(JSON.stringify(config)), config);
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
