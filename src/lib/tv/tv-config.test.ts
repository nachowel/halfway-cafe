import test from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_TV_CONFIG, normalizeTvConfig, parseTvConfig } from "./tv-config.ts";

test("missing or broken settings fall back to the defaults", () => {
  assert.deepEqual(parseTvConfig(null), DEFAULT_TV_CONFIG);
  assert.deepEqual(parseTvConfig("{broken"), DEFAULT_TV_CONFIG);
  assert.deepEqual(parseTvConfig("null"), DEFAULT_TV_CONFIG);
});

test("valid settings are kept and unsafe values are corrected", () => {
  assert.deepEqual(
    normalizeTvConfig({
      mode: "rotation",
      categorySlugs: ["drinks", "drinks", 4],
      hiddenItemIds: "tea",
      showQr: false,
      showDescriptions: "no",
      menuPageSeconds: 1,
    }),
    {
      ...DEFAULT_TV_CONFIG,
      mode: "rotation",
      categorySlugs: ["drinks"],
      showQr: false,
      menuPageSeconds: 5,
    },
  );
});
