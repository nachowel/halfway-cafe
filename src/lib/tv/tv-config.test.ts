import test from "node:test";
import assert from "node:assert/strict";

import {
  TV_SCREEN_IDS,
  applyOrder,
  defaultTvConfig,
  isTvScreenId,
  moveKey,
  moveTvCategory,
  normalizeTvConfig,
  parseTvConfig,
  resetTvDesign,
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
        animate: false,
        photoSeconds: 0,
        nameColor: "cream",
        priceColor: "red",
        columns: 5,
        columnWidths: [120, "wide", 900],
        textSizes: { heading: 10, name: 115, price: Number.NaN },
        photoSize: 500,
        photoSide: "top",
        media: [{ publicId: "other/file" }],
        unknown: true,
      },
      "1",
    ),
    {
      ...defaultTvConfig("1"),
      categorySlugs: ["drinks"],
      template: "black",
      showLogo: false,
      animate: false,
      photoSeconds: 3,
      nameColor: "cream",
      columnWidths: [120, 100, 130, 100],
      textSizes: { heading: 80, name: 115, description: 100, price: 100 },
      photoSize: 130,
    },
  );
});

test("TV 1 can never leave the menu", () => {
  const input = { displayMode: "slideshow", menuSeconds: 5 };
  assert.equal(normalizeTvConfig(input, "1").displayMode, "menu");
  assert.equal(normalizeTvConfig(input, "2").displayMode, "slideshow");
  assert.equal(normalizeTvConfig(input, "2").menuSeconds, 10);
  assert.equal(defaultTvConfig("3").displayMode, "menu");
});

test("the recommended design keeps the products, images and display mode of that TV", () => {
  const content = {
    displayMode: "both" as const,
    menuSeconds: 90,
    categorySlugs: ["drinks"],
    itemOrder: ["tea"],
    hiddenItemIds: ["cola"],
    media: [
      {
        publicId: "halfway-cafe/tv/steam",
        version: 1,
        format: "gif",
        animated: true,
        label: "",
        target: "item:tea",
      } as const,
    ],
  };
  const changed = {
    ...defaultTvConfig("3"),
    ...content,
    template: "black",
    columns: 4,
    photoSize: 130,
    showLogo: false,
  } as const;
  const reset = resetTvDesign({ ...changed, columnWidths: [80, 130, 100, 100] }, "3");
  assert.deepEqual(reset, { ...defaultTvConfig("3"), ...content });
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

test("a category takes its images and hidden products to its new TV", () => {
  const media = (publicId: string, target: string) =>
    ({ publicId, version: 1, format: "gif", animated: true, label: "", target }) as const;
  const configs = {
    "1": defaultTvConfig("1"),
    "2": { ...defaultTvConfig("2"), media: [media("burger", "item:plain-burger")] },
    "3": {
      ...defaultTvConfig("3"),
      hiddenItemIds: ["tea", "ham-panini"],
      media: [
        media("hot", "category:drinks-hot"),
        media("cup", "item:tea"),
        media("panini", "category:panini"),
      ],
    },
  };
  const ids = (list: { publicId: string }[]) => list.map(({ publicId }) => publicId);

  const moved = moveTvCategory(configs, "drinks", ["tea", "cola"], "2");
  assert.deepEqual(moved["2"].categorySlugs, ["sandwiches", "burgers", "drinks"]);
  assert.deepEqual(ids(moved["2"].media), ["burger", "hot", "cup"]);
  assert.deepEqual(moved["2"].hiddenItemIds, ["tea"]);
  assert.deepEqual(ids(moved["3"].media), ["panini"]);
  assert.deepEqual(moved["3"].hiddenItemIds, ["ham-panini"]);
  assert.deepEqual(moved["1"], configs["1"]);

  const off = moveTvCategory(configs, "drinks", ["tea", "cola"], null);
  assert.deepEqual(off["3"].categorySlugs, ["panini", "kids-menu"]);
  const back = moveTvCategory(off, "drinks", ["tea", "cola"], "3");
  assert.deepEqual(ids(back["3"].media).sort(), ["cup", "hot", "panini"]);
});
