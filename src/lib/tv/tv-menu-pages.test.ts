import test from "node:test";
import assert from "node:assert/strict";

import type { QrMenuCategory, QrMenuProduct } from "../qr-menu-data.ts";
import { DEFAULT_TV_CONFIG } from "./tv-config.ts";
import {
  TV_LAYOUT,
  buildTvMenuPages,
  estimateBlock,
  filterTvCategories,
  type TvMenuPage,
} from "./tv-menu-pages.ts";

function product(id: string, extra: Partial<QrMenuProduct> = {}): QrMenuProduct {
  return {
    id,
    name: `Item ${id}`,
    description: `About ${id}`,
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

function blocks(page: TvMenuPage) {
  return page.layout === "table" ? [page.block] : page.columns.flat();
}

function itemIds(pages: TvMenuPage[]) {
  return pages.flatMap((page) => blocks(page).flatMap((block) => block.items.map((i) => i.id)));
}

test("filters categories and hidden products, dropping empty categories", () => {
  const menu = [
    category("drinks", [product("tea"), product("cola")]),
    category("kids", [product("nuggets")]),
    category("lunch", [product("pie")]),
  ];
  assert.deepEqual(
    filterTvCategories(menu, {
      categorySlugs: ["drinks", "kids"],
      hiddenItemIds: ["cola", "nuggets"],
    }).map((entry) => [entry.slug, entry.products.map((item) => item.id)]),
    [["drinks", ["tea"]]],
  );
  assert.equal(filterTvCategories(menu, DEFAULT_TV_CONFIG).length, 3);
});

test("every product appears exactly once, in order, within the page height", () => {
  const menu = [
    category("a", many("a", 12)),
    category("b", many("b", 8, { description: "Served with chips." })),
    category("c", many("c", 45, { name: "A very long product name that needs two whole lines" })),
    category("d", many("d", 4)),
  ];
  const pages = buildTvMenuPages(menu, DEFAULT_TV_CONFIG);

  assert.deepEqual(
    itemIds(pages),
    menu.flatMap((entry) => entry.products.map((item) => item.id)),
  );
  for (const page of pages) {
    assert.ok(page.layout === "columns" && page.columns.length <= 2);
    for (const column of page.columns) {
      const height = column.reduce(
        (total, block) => total + estimateBlock(block) + block.items.length * page.rowSpread,
        0,
      );
      const gaps = (column.length - 1) * TV_LAYOUT.blockGap;
      assert.ok(height + gaps <= TV_LAYOUT.pageHeight, `column is ${height + gaps}px`);
    }
  }
});

test("a description shared by the whole category is shown once", () => {
  const [page] = buildTvMenuPages(
    [category("panini", many("p", 3, { description: "Pressed panini." }))],
    DEFAULT_TV_CONFIG,
  );
  const [block] = blocks(page);
  assert.equal(block.note, "Pressed panini.");
  assert.ok(block.items.every((item) => item.description === ""));
});

test("price variants use a table with only the labels in use", () => {
  const [page] = buildTvMenuPages(
    [
      category("sandwiches", [
        product("egg", { rollPrice: 2.2, sandwichPrice: 3, baguettePrice: 3.8 }),
        product("ham", { rollPrice: 2.5 }),
        product("special", { basePrice: 6 }),
      ]),
    ],
    DEFAULT_TV_CONFIG,
  );
  assert.equal(page.layout, "table");
  assert.ok(page.layout === "table");
  assert.deepEqual(page.priceLabels, ["Roll", "Sandwich", "Baguette"]);
  assert.deepEqual(
    page.block.items.map((item) => item.prices.map((price) => price.value)),
    [[2.2, 3, 3.8], [2.5], [6]],
  );
});

test("a category alone on its page fills both columns", () => {
  const [page] = buildTvMenuPages([category("burgers", many("b", 9))], DEFAULT_TV_CONFIG);
  assert.ok(page.layout === "columns");
  assert.deepEqual(
    page.columns.map(([block]) => [block.items.length, block.continued]),
    [[5, false], [4, true]],
  );
});

test("an empty menu produces no pages", () => {
  assert.deepEqual(buildTvMenuPages([], DEFAULT_TV_CONFIG), []);
});
