import test from "node:test";
import assert from "node:assert/strict";

import { SET_BREAKFAST_NOTE } from "../menu-notes.ts";
import type { QrMenuCategory, QrMenuProduct } from "../qr-menu-data.ts";
import {
  TV_PERCENT,
  TV_SCREENS,
  TV_SCREEN_IDS,
  defaultTvConfig,
  type TvConfig,
  type TvScreenId,
} from "./tv-config.ts";
import type { TvMedia } from "./tv-media.ts";
import {
  buildTvBoard,
  getBoardPhotos,
  getBoardItemIds,
  isHotDrink,
  repeatsName,
  selectTvCategories,
  shortName,
  type TvBoard,
} from "./tv-board.ts";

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

function board(
  categories: QrMenuCategory[],
  changes: Partial<TvConfig> = {},
  screen: TvScreenId = "2",
  photos: Record<string, string> = {},
): TvBoard {
  const categorySlugs = categories.map(({ slug }) => slug);
  const config = { ...defaultTvConfig(screen), categorySlugs, ...changes };
  const media = Object.fromEntries(
    config.media.map(({ publicId }) => [
      publicId,
      { src: `${publicId}-moving`, still: `${publicId}-still` },
    ]),
  );
  const result = buildTvBoard(screen, categories, { products: photos, media }, config);
  assert.ok(result);
  return result;
}

const NO_PHOTOS = { products: {}, media: {} };

function upload(publicId: string, target: string): TvMedia {
  return { publicId, version: 1, format: "gif", animated: true, label: "", target };
}

const blocksOf = (value: TvBoard) => value.columns.flatMap((column) => column.blocks);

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
    splitDrinks: true,
  });

  assert.deepEqual(
    selected.map((entry) => [entry.slug, entry.products.map((item) => item.id)]),
    [
      ["lunch", ["stew", "pie", "soup"]],
      ["drinks", ["tea"]],
    ],
  );
  assert.deepEqual(menu, before);
  const empty = { ...defaultTvConfig("1"), categorySlugs: [] };
  assert.equal(buildTvBoard("1", menu, NO_PHOTOS, empty), null);
});

test("the default TVs together show a full-size menu, each product once", () => {
  const sizes: Record<string, number> = {
    breakfast: 12,
    omelettes: 8,
    "pancakes-eggs": 5,
    lunch: 15,
    "jacket-potatoes": 12,
    "sides-extras": 8,
    sandwiches: 14,
    burgers: 9,
    panini: 9,
    "kids-menu": 4,
    drinks: 12,
  };
  const menu = Object.entries(sizes).map(([slug, count]) => category(slug, many(slug, count)));
  const shown = TV_SCREEN_IDS.flatMap((screen) => {
    const result = buildTvBoard(screen, menu, NO_PHOTOS, defaultTvConfig(screen));
    assert.ok(result);
    assert.deepEqual(result.omitted, []);
    assert.ok(result.metrics.name >= TV_SCREENS[screen].minName);
    return getBoardItemIds(result);
  });
  assert.equal(shown.length, 108);
  assert.equal(new Set(shown).size, 108);
});

test("text shrinks to fit, then reports what cannot fit instead of paging", () => {
  const small = board([category("a", many("a", 10))]);
  const fuller = board([category("a", many("a", 12)), category("b", many("b", 11))]);
  assert.ok(fuller.metrics.name < small.metrics.name);
  assert.deepEqual(fuller.omitted, []);

  const menu = ["a", "b", "c", "d"].map((slug) => category(slug, many(slug, 20)));
  const tooMuch = board(menu);
  assert.ok(tooMuch.omitted.length > 0);
  assert.ok(tooMuch.metrics.name >= TV_SCREENS["2"].minName);
  assert.equal(getBoardItemIds(tooMuch).length + tooMuch.omitted.length * 20, 80);
});

test("a price change keeps every product in the same place", () => {
  const items = many("a", 12);
  const withoutPrices = (value: TvBoard) =>
    JSON.stringify(value, (key, entry) => (key === "prices" ? undefined : entry));
  const changed = board([
    category(
      "a",
      items.map((item) => ({ ...item, basePrice: 12.75 })),
    ),
  ]);
  assert.equal(withoutPrices(board([category("a", items)])), withoutPrices(changed));
  assert.equal(blocksOf(changed)[0].lists[0][0].prices[0].value, 12.75);
});

test("price variants share one row under only the labels in use", () => {
  const [block] = blocksOf(
    board([
      category("sandwiches", [
        product("egg", { rollPrice: 2.2, baguettePrice: 3.8 }),
        product("special", { basePrice: 6 }),
      ]),
    ]),
  );
  assert.deepEqual(block.priceLabels, ["Roll", "Baguette"]);
  assert.equal(block.lists.length, 1);
});

test("shared descriptions appear once and ones that repeat the name are left out", () => {
  const menu = [category("panini", many("p", 3, { description: "Pressed panini." }))];
  const [block] = blocksOf(board(menu));
  assert.equal(block.note, "Pressed panini.");
  assert.ok(block.lists.flat().every((item) => item.description === ""));
  assert.equal(blocksOf(board(menu, { showDescriptions: false }))[0].note, "");

  const repeats = (name: string, description: string) => repeatsName({ name, description });
  assert.ok(repeats("Plain Burger", "Plain burger."));
  assert.ok(repeats("1/4 Pounder with Cheese", "Quarter pounder with cheese."));
  assert.ok(!repeats("Single Brunch", "Burger, egg, onions, chips and beans."));
});

test("names drop only words their own heading already says", () => {
  assert.equal(shortName("Egg & Bacon Sandwich", "sandwiches"), "Egg & Bacon");
  assert.equal(shortName("Jacket Potato with Cheese", "jacket-potatoes"), "Cheese");
  assert.equal(shortName("Cheese Omelette", "omelettes"), "Cheese");
  assert.equal(shortName("Cheese Burger", "burgers"), "Cheese Burger");
  assert.equal(shortName("Egg Sandwich", "breakfast"), "Egg Sandwich");
  assert.equal(shortName("Sandwich", "sandwiches"), "Sandwich");
});

test("photo cards take the first seven products and need no photo", () => {
  const menu = [category("a", many("a", 9)), category("b", many("b", 4))];
  const result = board(menu, {}, "1", { a0: "/a0.png" });
  assert.equal(result.cards.length, 7);
  assert.equal(result.cards[0].photo, "/a0.png");
  assert.equal(result.cards[1].photo, null);
  assert.equal(blocksOf(result)[0].lists.flat().length, 2);
  assert.equal(new Set(getBoardItemIds(result)).size, 13);
});

test("set breakfasts share one heading, short names and the verified note", () => {
  const sets = [1, 2, 3, 4, 5].map((n) => product(`s${n}`, { name: `Set Breakfast ${n}` }));
  const menu = [category("breakfast", [...sets, ...many("x", 4)]), category("lunch", many("l", 3))];
  // Set 5 is saved with the photo of Set 1.
  const photos = { s1: "/one.png", s2: "/two.png", s5: "/one.png" };
  const result = board(menu, {}, "1", photos);
  assert.deepEqual(result.cardsHeading, { name: "Set Breakfasts", note: SET_BREAKFAST_NOTE });
  assert.deepEqual(result.cards.map((card) => card.name), ["Set 1", "Set 2", "Set 3", "Set 4", "Set 5"]);
  assert.deepEqual(result.cards.map((card) => card.photo), ["/one.png", "/two.png", null, null, null]);
  assert.equal(new Set(getBoardItemIds(result)).size, 12);

  const media = [upload("five", "item:s5")];
  assert.equal(board(menu, { media }, "1", photos).cards[4].photo, "five-moving");
  assert.equal(board(menu, { showDescriptions: false }, "1").cardsHeading?.note, "");
  assert.equal(board([category("a", many("a", 9))], {}, "1").cardsHeading, null);
});

test("every design choice keeps all products and readable names", () => {
  const menu = ["a", "b", "c", "d"].map((slug) => category(slug, many(slug, 6)));
  for (const columns of [null, 2, 3, 4] as const) {
    for (const size of [TV_PERCENT.min, TV_PERCENT.max]) {
      const textSizes = { heading: size, name: size, description: size, price: size };
      const columnWidths = [130, 80, 100, 100];
      const result = board(menu, { columns, columnWidths, textSizes, photoSize: size });
      assert.deepEqual(result.omitted, []);
      assert.equal(new Set(getBoardItemIds(result)).size, 24);
      assert.ok(result.metrics.name >= TV_SCREENS["2"].minName);
      assert.equal(result.columnWidths.length, result.columns.length);
      if (columns) {
        assert.equal(result.columns.length, columns);
        assert.ok(result.columnWidths[0] > result.columnWidths[1] * 1.6);
      }
    }
  }
});

test("a long word makes the text smaller instead of being cut", () => {
  const menu = (name: string) =>
    ["a", "b", "c", "d"].map((slug) => category(slug, [product(slug, { name, description: "" })]));
  const nameSize = (name: string) => board(menu(name), { columns: 4 }).metrics.name;
  assert.ok(nameSize("Worcestershiresauce") < nameSize("Pie"));
});

test("a larger part grows compared with the rest of the text", () => {
  const menu = [category("a", many("a", 12)), category("b", many("b", 11))];
  const normal = board(menu).metrics;
  const textSizes = { heading: 100, name: 100, description: 100, price: 130 };
  const larger = board(menu, { textSizes }).metrics;
  assert.ok(larger.price / larger.name > (normal.price / normal.name) * 1.2);
});

test("no photo is shown in two places", () => {
  const menu = [category("a", many("a", 8, { description: "" }))];
  const photos = Object.fromEntries(menu[0].products.map(({ id }) => [id, `/${id}.png`]));
  const result = board(menu, {}, "2", photos);
  assert.ok(result.columns[0].strip);
  const used = [
    ...blocksOf(result).flatMap((block) => block.photos),
    ...result.columns.flatMap((column) => column.strip?.slots.flat() ?? []),
  ];
  assert.equal(new Set(used).size, used.length);
});

test("a long heading keeps its words instead of its photo", () => {
  const photos = { a0: "/a0.png" };
  const menu = [category("a", many("a", 3)), category("b", many("b", 3))];
  assert.equal(blocksOf(board(menu, {}, "2", photos))[0].photos.length, 1);
  menu[0].name = "Pancakes, Eggs and Traditional Breakfasts to Share";
  const [block] = blocksOf(board(menu, {}, "2", photos));
  assert.equal(block.name, menu[0].name);
  assert.deepEqual(block.photos, []);
});

test("drinks can be listed as hot and cold without losing any", () => {
  const names = ["Tea", "Latte", "Hot Chocolate", "Cans", "Iced Coffee", "Milkshake", "Red Bull"];
  assert.deepEqual(names.filter(isHotDrink), ["Tea", "Latte", "Hot Chocolate"]);

  const menu = [category("drinks", names.map((name) => product(name, { name })))];
  const split = board(menu);
  assert.deepEqual(blocksOf(split).map((block) => block.name).sort(), ["Cold Drinks", "Hot Drinks"]);
  assert.deepEqual(getBoardItemIds(split).sort(), [...names].sort());
  assert.deepEqual(blocksOf(board(menu, { splitDrinks: false })).map(({ slug }) => slug), ["drinks"]);

  const coldOnly = [category("drinks", [product("cans", { name: "Cans" })])];
  assert.deepEqual(blocksOf(board(coldOnly)).map(({ slug }) => slug), ["drinks"]);
});

test("uploaded images replace website photos without moving any text", () => {
  const menu = [category("a", many("a", 9)), category("b", many("b", 6))];
  const photos = Object.fromEntries(menu.flatMap((c) => c.products.map(({ id }) => [id, `/${id}`])));
  const media = [upload("steam", "category:b"), upload("egg", "item:a1"), upload("old", "item:gone")];
  const plain = board(menu, {}, "1", photos);
  const moving = board(menu, { media }, "1", photos);

  const b = blocksOf(moving).find((block) => block.slug === "b");
  assert.deepEqual(b?.photos, ["steam-moving"]);
  assert.equal(moving.cards[1].photo, "egg-moving");
  assert.equal(moving.cards[0].photo, "/a0");
  assert.ok(!getBoardPhotos(moving).includes("old-moving"));

  const still = getBoardPhotos(board(menu, { media, animate: false }, "1", photos));
  assert.ok(still.includes("steam-still") && still.includes("egg-still"));
  assert.ok(!still.some((photo) => photo.endsWith("-moving")));

  const text = (value: TvBoard) =>
    JSON.stringify(value, (key, entry) =>
      ["photo", "photos", "sparePhotos", "strip"].includes(key) ? undefined : entry,
    );
  assert.equal(text(moving), text(plain));
});
