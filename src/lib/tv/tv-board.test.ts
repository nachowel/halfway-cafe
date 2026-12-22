import test from "node:test";
import assert from "node:assert/strict";

import type { QrMenuCategory, QrMenuProduct } from "../qr-menu-data.ts";
import { DEFAULT_TV_CONFIG, type TvConfig } from "./tv-config.ts";
import { buildTvBoard, repeatsName, selectTvCategories, type TvBoard } from "./tv-board.ts";

function product(id: string, extra: Partial<QrMenuProduct> = {}): QrMenuProduct {
  return {
    id,
    name: `Item ${id}`,
    description: `About ${id} today`,
    category: "",
    sortOrder: 0,
    basePrice: 5,
    rollPrice: null,
    sandwichPrice: null,
    baguettePrice: null,
    ...extra,
  };
}

function category(slug: string, products: QrMenuProduct[]): QrMenuCategory {
  return { id: slug, slug, name: slug, sortOrder: 0, products };
}

function many(prefix: string, count: number, extra: Partial<QrMenuProduct> = {}) {
  return Array.from({ length: count }, (_, index) => product(`${prefix}${index}`, extra));
}

function config(changes: Partial<TvConfig>): TvConfig {
  return { ...DEFAULT_TV_CONFIG, ...changes };
}

function board(categories: QrMenuCategory[], changes: Partial<TvConfig> = {}): TvBoard {
  const photos = Object.fromEntries(
    categories.map(({ slug }) => [slug, [1, 2, 3, 4].map((index) => `${slug}-${index}`)]),
  );
  const categorySlugs = categories.map(({ slug }) => slug);
  const result = buildTvBoard(categories, photos, config({ categorySlugs, ...changes }));
  assert.ok(result);
  return result;
}

function itemIds({ wide, narrow }: TvBoard) {
  return [wide, narrow].flatMap((zone) =>
    zone.blocks.flatMap((block) => block.columns.flat().map((item) => item.id)),
  );
}

test("a TV shows only its chosen categories, in its own order", () => {
  const menu = [
    category("drinks", [product("tea"), product("cola")]),
    category("kids", [product("nuggets")]),
    category("lunch", [product("pie"), product("soup"), product("stew")]),
  ];
  const before = structuredClone(menu);
  const selected = selectTvCategories(menu, {
    categorySlugs: ["lunch", "removed-category", "drinks"],
    itemOrder: ["stew", "pie"],
    hiddenItemIds: ["cola"],
  });

  assert.deepEqual(
    selected.map((entry) => [entry.slug, entry.products.map((item) => item.id)]),
    [
      ["lunch", ["stew", "pie", "soup"]],
      ["drinks", ["tea"]],
    ],
  );
  assert.deepEqual(menu, before);
  assert.equal(buildTvBoard(menu, {}, config({ categorySlugs: [] })), null);
});

test("everything chosen is on the one board, each product once", () => {
  const result = board([
    category("a", many("a", 12)),
    category("b", many("b", 8, { description: "Served with chips." })),
    category("c", many("c", 9)),
  ]);
  assert.deepEqual(result.omitted, []);
  const ids = itemIds(result);
  assert.equal(ids.length, 29);
  assert.equal(new Set(ids).size, 29);
});

test("text shrinks to fit, then reports what cannot fit instead of paging", () => {
  const small = board([category("a", many("a", 10))]);
  const fuller = board([category("a", many("a", 16)), category("b", many("b", 13))]);
  assert.ok(fuller.metrics.name < small.metrics.name);
  assert.deepEqual(fuller.omitted, []);

  const tooMuch = board(["a", "b", "c", "d"].map((slug) => category(slug, many(slug, 20))));
  assert.ok(tooMuch.omitted.length > 0);
  assert.ok(tooMuch.metrics.name >= 24);
});

test("a price change keeps every product in the same place", () => {
  const items = many("a", 12);
  const withoutPrices = (value: TvBoard) =>
    JSON.stringify(value, (key, entry) => (key === "prices" ? undefined : entry));
  const changed = items.map((item) => ({ ...item, basePrice: 12.75 }));
  assert.equal(
    withoutPrices(board([category("a", items)])),
    withoutPrices(board([category("a", changed)])),
  );
  assert.equal(
    board([category("a", changed)]).wide.blocks[0].columns[0][0].prices[0].value,
    12.75,
  );
});

test("price variants list only the labels in use", () => {
  const [block] = board([
    category("sandwiches", [
      product("egg", { rollPrice: 2.2, baguettePrice: 3.8 }),
      product("special", { basePrice: 6 }),
    ]),
  ]).wide.blocks;
  assert.deepEqual(block.priceLabels, ["Roll", "Baguette"]);
  assert.equal(block.columns.length, 1);
});

test("shared descriptions appear once and ones that repeat the name are left out", () => {
  const items = many("p", 3, { description: "Pressed panini." });
  const [block] = board([category("panini", items)]).wide.blocks;
  assert.equal(block.note, "Pressed panini.");
  assert.ok(block.columns.flat().every((item) => item.description === ""));

  const repeats = (name: string, description: string) => repeatsName({ name, description });
  assert.ok(repeats("Plain Burger", "Plain burger."));
  assert.ok(repeats("1/4 Pounder with Cheese", "Quarter pounder with cheese."));
  assert.ok(!repeats("Single Brunch", "Burger, egg, onions, chips and beans."));

  const [hidden] = board([category("panini", items)], { showDescriptions: false }).wide.blocks;
  assert.equal(hidden.note, "");
});

test("each picture area gets its own photos and the QR code replaces one", () => {
  const menu = [category("a", many("a", 6)), category("b", many("b", 4))];
  const withQr = board(menu);
  const withoutQr = board(menu, { showQr: false });
  assert.equal(withQr.railPhotos.length, 2);
  assert.equal(withoutQr.railPhotos.length, 3);

  const used = [...withQr.railPhotos, withQr.wide.photos ?? [], withQr.narrow.photos ?? []].flat();
  assert.ok(used.length > 0);
  assert.equal(new Set(used).size, used.length);
  assert.ok(buildTvBoard(menu, {}, config({ categorySlugs: ["a"] })));
});
