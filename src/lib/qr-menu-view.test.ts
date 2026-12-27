import test from "node:test";
import assert from "node:assert/strict";

import type { QrMenuCategory, QrMenuProduct } from "./qr-menu-data.ts";
import { buildQrMenuSection, orderQrCategories, repeatsName, splitDrinks } from "./qr-menu-view.ts";

function product(name: string, description: string, variants?: [number, number, number]): QrMenuProduct {
  return {
    id: name,
    name,
    description,
    category: "test",
    sortOrder: 1,
    basePrice: 5,
    rollPrice: variants?.[0] ?? null,
    sandwichPrice: variants?.[1] ?? null,
    baguettePrice: variants?.[2] ?? null,
  };
}

function category(slug: string, products: QrMenuProduct[] = []): QrMenuCategory {
  return { id: slug, name: slug, slug, sortOrder: 1, products };
}

test("drops a description only when it repeats the name", () => {
  assert.equal(repeatsName("Bacon Sandwich", "Classic bacon sandwich."), true);
  assert.equal(repeatsName("B.L.T. Sandwich", "Bacon, lettuce and tomato."), false);
  assert.equal(repeatsName("King Size Burger", "Large burger."), false);
});

test("shows a shared description once and keeps the different ones", () => {
  const section = buildQrMenuSection(
    category("omelettes", [
      product("Plain Omelette", "Served with chips and beans."),
      product("Ham Omelette", "Served with chips and beans."),
      product("3 Item Omelette", "Any 3 items. Served with chips and beans."),
    ]),
  );
  assert.equal(section.note, "Served with chips and beans.");
  assert.deepEqual(section.rows.map((row) => row.description), [
    "",
    "",
    "Any 3 items. Served with chips and beans.",
  ]);
});

test("merges roll and sandwich columns only while every price matches", () => {
  const same = buildQrMenuSection(
    category("s", [product("Egg", "", [3.7, 3.7, 4.5]), product("Ham", "", [3.5, 3.5, 4.5])]),
  );
  assert.deepEqual(same.priceLabels, ["Roll or sandwich", "Baguette"]);
  assert.deepEqual(same.rows[0].prices, [3.7, 4.5]);

  const different = buildQrMenuSection(
    category("s", [product("Egg", "", [3.7, 3.7, 4.5]), product("Ham", "", [3.5, 3.9, 4.5])]),
  );
  assert.deepEqual(different.priceLabels, ["Roll", "Sandwich", "Baguette"]);
  assert.deepEqual(different.rows[1].prices, [3.5, 3.9, 4.5]);
});

test("does not use columns when products have different variants", () => {
  const section = buildQrMenuSection(
    category("s", [product("Egg", "", [3.7, 3.7, 4.5]), product("Soup", "")]),
  );
  assert.deepEqual(section.priceLabels, []);
});

test("keeps breakfast categories together and loses none", () => {
  const ordered = orderQrCategories(
    ["breakfast", "drinks", "alternative-breakfasts", "create-your-own-breakfast", "salads"].map(
      (slug) => category(slug),
    ),
  );
  assert.deepEqual(ordered.map((item) => item.slug), [
    "breakfast",
    "create-your-own-breakfast",
    "alternative-breakfasts",
    "drinks",
    "salads",
  ]);
});

test("puts every drink in exactly one group", () => {
  const groups = splitDrinks(
    category(
      "drinks",
      ["Tea", "Latte", "Cans", "Orange / Apple Juice", "Milkshake", "Herbal Tea", "Iced Latte",
        "Very Berry Smoothie", "Add Syrup or Plant Milk", "Something New"].map((name) => product(name, "")),
    ),
  );
  assert.deepEqual(groups.map((group) => [group.name, group.products.map(({ name }) => name)]), [
    ["Hot Drinks", ["Tea", "Latte", "Herbal Tea", "Add Syrup or Plant Milk"]],
    ["Cold Drinks", ["Cans", "Orange / Apple Juice", "Iced Latte", "Something New"]],
    ["Milkshakes", ["Milkshake"]],
    ["Smoothies", ["Very Berry Smoothie"]],
  ]);
});

test("leaves out empty drink groups", () => {
  assert.deepEqual(
    splitDrinks(category("drinks", [product("Tea", "")])).map((group) => group.slug),
    ["drinks-hot"],
  );
});
