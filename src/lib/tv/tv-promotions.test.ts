import test from "node:test";
import assert from "node:assert/strict";

import type { QrMenuCategory, QrMenuProduct } from "../qr-menu-data.ts";
import {
  TV_PROMOTION_LIMITS,
  TV_PROMOTION_TEXT,
  buildPromotionView,
  cafeTime,
  createTvPromotion,
  getPromotionStatus,
  getPromotionTitleSize,
  getScreenPromotions,
  isPromotionDue,
  normalizeTvPromotions,
  parseTvPromotions,
  type TvPromotion,
} from "./tv-promotions.ts";

const BURGER: QrMenuProduct = {
  id: "burger",
  name: "Double Brunch",
  description: "2 burgers and chips.",
  category: "Burgers",
  sortOrder: 1,
  basePrice: 9.5,
  rollPrice: null,
  sandwichPrice: null,
  baguettePrice: null,
};
const EGG = { ...BURGER, id: "egg", name: "Egg", rollPrice: 2.2, sandwichPrice: 3 };
const PRODUCTS = [BURGER, EGG];
const IMAGE = {
  publicId: "halfway-cafe/tv/steam",
  version: 1,
  format: "webp",
  animated: true,
  label: "steam.webp",
} as const;
const PHOTOS = {
  products: { burger: "/burger", egg: "/egg" },
  media: { [IMAGE.publicId]: { src: "/moving", still: "/still" } },
};

const promotion = (changes: Partial<TvPromotion> = {}): TvPromotion => ({
  ...createTvPromotion("p1"),
  ...changes,
});
const view = (changes: Partial<TvPromotion>, animate = true) =>
  buildPromotionView(promotion(changes), PRODUCTS, PHOTOS, animate);

test("a menu product always shows its live price, never a stored one", () => {
  const shown = view({ itemId: "burger", price: 1 });
  assert.equal(shown?.price, "£9.50");
  assert.equal(shown?.title, "Double Brunch");
  assert.equal(shown?.description, "2 burgers and chips.");
  assert.equal(shown?.photo, "/burger");
  assert.equal(view({ itemId: "egg" })?.price, "From £2.20");
  assert.equal(view({ itemId: "burger", showMenuPrice: false })?.price, null);
  assert.equal(view({ itemId: "removed" }), null);
});

test("the cafe's own text needs a title, and price and photo are optional", () => {
  assert.equal(view({}), null);
  assert.equal(view({ title: "Soup of the day" })?.price, null);
  assert.equal(view({ title: "Soup of the day" })?.photo, null);
  const soup = view({ title: "Soup", price: 4.5, photoItemId: "egg" });
  assert.equal(soup?.price, "£4.50");
  assert.equal(soup?.photo, "/egg");
  assert.equal(view({ title: "Soup", image: IMAGE, photoItemId: "egg" })?.photo, "/moving");
  assert.equal(view({ title: "Soup", image: IMAGE }, false)?.photo, "/still");
});

test("each TV gets only its own active promotions, in order", () => {
  const menu = [{ id: "c", slug: "burgers", name: "", sortOrder: 0, products: PRODUCTS }];
  const list = [
    promotion({ id: "both", title: "A" }),
    promotion({ id: "three", title: "B", screens: ["3"] }),
    promotion({ id: "off", title: "C", active: false }),
    promotion({ id: "two", itemId: "egg", screens: ["2"] }),
  ];
  const ids = (screen: "1" | "2" | "3") =>
    getScreenPromotions(screen, list, menu as QrMenuCategory[], PHOTOS, true).map(({ id }) => id);
  assert.deepEqual(ids("1"), []);
  assert.deepEqual(ids("2"), ["both", "two"]);
  assert.deepEqual(ids("3"), ["both", "three"]);
});

test("times follow the clock in the cafe, in winter and summer", () => {
  assert.equal(cafeTime(Date.UTC(2026, 11, 24, 9, 5)), "2026-12-24T09:05");
  assert.equal(cafeTime(Date.UTC(2026, 6, 1, 23, 30)), "2026-07-02T00:30");
  const times = { startsAt: "2026-12-24T09:00", endsAt: "2026-12-24T17:00" };
  assert.equal(isPromotionDue(times, "2026-12-24T08:59"), false);
  assert.equal(isPromotionDue(times, "2026-12-24T09:00"), true);
  assert.equal(isPromotionDue(times, "2026-12-24T17:00"), false);
  assert.equal(isPromotionDue({ startsAt: null, endsAt: null }, "2026-01-01T00:00"), true);
});

test("the admin sees why a promotion is not showing", () => {
  const now = "2026-12-24T12:00";
  const status = (changes: Partial<TvPromotion>, hasView = true) =>
    getPromotionStatus(promotion(changes), hasView, now).text;
  assert.equal(status({}), "On");
  assert.equal(status({ active: false }), "Off");
  assert.equal(status({ screens: [] }), "No TV chosen");
  assert.equal(status({ startsAt: "2026-12-25T00:00" }), "Scheduled");
  assert.equal(status({ endsAt: "2026-12-24T12:00" }), "Ended");
  assert.equal(
    status({ startsAt: "2026-12-26T00:00", endsAt: "2026-12-25T00:00" }),
    "Ends before it starts",
  );
  assert.equal(status({}, false), "Needs a title");
  assert.equal(status({ itemId: "gone" }, false), "Product is not on the menu");
});

test("saved promotions are kept and unsafe values are corrected", () => {
  const good = promotion({ title: "Soup", price: 4.5, image: IMAGE, startsAt: "2026-12-24T09:00" });
  assert.deepEqual(parseTvPromotions(JSON.stringify([good])), [good]);
  for (const value of [null, "", "{broken", "{}"]) assert.deepEqual(parseTvPromotions(value), []);

  const [fixed, ...others] = normalizeTvPromotions([
    {
      id: "x",
      active: "yes",
      template: "flash",
      title: `  ${"Long ".repeat(30)}`,
      price: -3,
      image: { ...IMAGE, publicId: "other/file" },
      screens: ["1", "3", "3"],
      seconds: 1,
      startsAt: "tomorrow",
      endsAt: "2026-13-40T99:00",
    },
    { id: "x", title: "Same id" },
    { id: "bad id!" },
    null,
  ]);
  assert.deepEqual(others, []);
  assert.equal(fixed.title.length <= TV_PROMOTION_LIMITS.title, true);
  assert.deepEqual(
    { ...fixed, title: "" },
    { ...promotion({ id: "x", active: false, screens: ["3"], seconds: 5 }) },
  );
});

test("a title is as large as it can be without splitting a word", () => {
  const size = (title: string, extra = {}) =>
    getPromotionTitleSize({ title, subtitle: "", description: "", price: null, ...extra });
  assert.ok(size("Soup") > size("Mediterranean Breakfast"));
  assert.ok("Mediterranean".length * size("Mediterranean Breakfast") * 0.56 <= TV_PROMOTION_TEXT.width);
  const full = { subtitle: "s ".repeat(30), description: "word ".repeat(28), price: "£10.90" };
  assert.ok(size("Double Brunch with chips and beans today", full) >= 56);
});
