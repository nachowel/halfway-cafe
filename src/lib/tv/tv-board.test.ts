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
import type { TvMedia, TvPhoto } from "./tv-media.ts";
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
import { SAFETY, lineWidths, textWidth } from "./tv-text.ts";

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
  cutouts: Record<string, TvPhoto> = {},
): TvBoard {
  const categorySlugs = categories.map(({ slug }) => slug);
  const config = { ...defaultTvConfig(screen), categorySlugs, ...changes };
  const media = Object.fromEntries(
    config.media.map(({ publicId }) => [
      publicId,
      { src: `${publicId}-moving`, still: `${publicId}-still` },
    ]),
  );
  const result = buildTvBoard(screen, categories, { products: photos, media, cutouts }, config);
  assert.ok(result);
  return result;
}

const NO_PHOTOS = { products: {}, media: {} };

function upload(publicId: string, target: string): TvMedia {
  return { publicId, version: 1, format: "gif", animated: true, label: "", target, shape: "photo" };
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
  assert.equal(result.cards[0].photo?.src, "/a0.png");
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
  assert.deepEqual(result.cards.map((card) => card.photo?.src ?? null), [
    "/one.png",
    "/two.png",
    null,
    null,
    null,
  ]);
  assert.equal(new Set(getBoardItemIds(result)).size, 12);

  const media = [upload("five", "item:s5")];
  assert.equal(board(menu, { media }, "1", photos).cards[4].photo?.src, "five-moving");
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
  const used = getBoardPhotos(result);
  assert.ok(used.length > 1);
  assert.equal(new Set(used).size, used.length);
});

test("photos without a background are used instead of framed ones", () => {
  const menu = [category("a", many("a", 5)), category("b", many("b", 5))];
  const photos = { a0: "/a0.png", a1: "/a1.png", b0: "/b0.png" };
  const cutouts: Record<string, TvPhoto> = { a1: { src: "/cut.webp", shape: "cutout" } };
  const shown = getBoardPhotos(board(menu, {}, "2", photos, cutouts));
  assert.deepEqual([...shown].sort(), ["/b0.png", "/cut.webp"]);

  cutouts.a4 = { src: "/own.webp", shape: "cutout", own: true };
  const a = blocksOf(board(menu, {}, "2", photos, cutouts)).find(({ slug }) => slug === "a");
  assert.equal(a?.photos[0]?.src ?? a?.rail[0][0].src, "/own.webp");
});

test("a photo beside the text stays inside its own category", () => {
  const menu = ["a", "b", "c", "d"].map((slug) => category(slug, many(slug, 6)));
  const photos = Object.fromEntries(menu.map(({ slug }) => [`${slug}0`, `/${slug}.png`]));
  for (const photoSize of [TV_PERCENT.min, 100, TV_PERCENT.max]) {
    const result = board(menu, { photoSize, columns: 4 }, "2", photos);
    assert.equal(getBoardPhotos(result).length, 4);
    result.columns.forEach((column, index) => {
      for (const spot of column.blocks.flatMap(({ spots }) => spots)) {
        assert.ok(spot.x > 0 && spot.y >= 0);
        assert.ok(spot.x + spot.width <= result.columnWidths[index] + 1);
      }
    });
  }
});

test("a photo never covers a long heading", () => {
  const menu = ["a", "b", "c", "d"].map((slug) => category(slug, many(slug, 3)));
  const long = "Long product names that need nearly all of the line";
  menu[0].products = many("a", 3, { name: long, description: "" });
  const block = () => {
    const blocks = blocksOf(board(menu, { columns: 4 }, "2", { a0: "/a0.png" }));
    return blocks.find(({ slug }) => slug === "a");
  };
  menu[0].name = "Pancakes, Eggs and Traditional Breakfasts to Share";
  assert.equal(block()?.name, menu[0].name);
  assert.ok(block()?.spots.every((spot) => spot.y >= block()!.headingBox));
});

test("a photo never covers a name that just fits on one line", () => {
  const items = [
    ["Canadian Pancake Breakfast", "Two pancakes with maple syrup, 2 scrambled eggs and 3 bacon."],
    ["New York Pancake Breakfast", "Two pancakes with maple syrup, 2 fried eggs, 2 bacon and 2 hash browns."],
    ["Eggs Royale", "2 poached eggs on a muffin with hollandaise sauce and salad."],
  ];
  const menu = ["a", "b", "c", "d"].map((slug) =>
    category(
      slug,
      // Repeated, so that the text is about as small as on TV 1.
      Array.from({ length: 9 }, (_, index) => {
        const [name, description] = items[index % items.length];
        return product(`${slug}${index}`, { name, description });
      }),
    ),
  );
  let checked = 0;
  for (let size = TV_PERCENT.min; size <= TV_PERCENT.max; size += 1) {
    const textSizes = { heading: 100, name: size, description: 100, price: 100 };
    const result = board(menu, { columns: 4, showPhotoCards: false, textSizes }, "1", { a0: "/a0.png" });
    const m = result.metrics;
    const [block] = result.columns[0].blocks;
    const nameSpace = result.columnWidths[0] - m.priceColumn - m.leader / 2;
    const widest = textWidth(items[1][0], m.name) / SAFETY;
    if (widest > nameSpace) continue;
    checked += 1;
    // Every name is one line here, so the second one starts at a known height.
    const spread = result.columns[0].rowSpread;
    const width = result.columnWidths[0];
    const firstLines = lineWidths(items[0][1], m.description, width * SAFETY).length;
    const top =
      block.headingBox + m.headingMargin + m.rowPadding + spread + m.nameLine +
      firstLines * m.descriptionLine + (m.rowPadding + spread) / 2;
    for (const spot of block.spots) {
      const apart = spot.y >= top + m.nameLine || spot.y + spot.height <= top;
      assert.ok(apart || spot.x >= widest, `covered at ${size}%`);
    }
  }
  assert.ok(checked > 0);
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
  assert.deepEqual(b?.photos.map(({ src }) => src), ["steam-moving"]);
  assert.equal(moving.cards[1].photo?.src, "egg-moving");
  assert.equal(moving.cards[0].photo?.src, "/a0");
  assert.ok(!getBoardPhotos(moving).includes("old-moving"));

  const still = getBoardPhotos(board(menu, { media, animate: false }, "1", photos));
  assert.ok(still.includes("steam-still") && still.includes("egg-still"));
  assert.ok(!still.some((photo) => photo.endsWith("-moving")));

  const text = (value: TvBoard) =>
    JSON.stringify(value, (key, entry) =>
      ["photo", "photos", "sparePhotos", "strip", "rail", "spots"].includes(key) ? undefined : entry,
    );
  assert.equal(text(moving), text(plain));
});
