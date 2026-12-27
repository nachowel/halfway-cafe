import {
  getQrMenuPriceOptions,
  type QrMenuCategory,
  type QrMenuProduct,
} from "./qr-menu-data.ts";

/** Words that add nothing when the rest of a description repeats the product name. */
const FILLER_WORDS = new Set(["a", "and", "classic", "of", "served", "the", "with"]);

export interface QrMenuRow {
  product: QrMenuProduct;
  description: string;
  prices: number[];
}

export interface QrMenuSection {
  id: string;
  name: string;
  slug: string;
  /** A description most products share, shown once under the heading. */
  note: string;
  /** Column headings for priced variants; empty when products have one price. */
  priceLabels: string[];
  rows: QrMenuRow[];
}

function words(value: string) {
  return value.toLowerCase().match(/[a-z0-9/]+/g) ?? [];
}

/** True when the description only repeats words already in the product name. */
export function repeatsName(name: string, description: string) {
  const nameWords = new Set(words(name));
  return words(description).every((word) => nameWords.has(word) || FILLER_WORDS.has(word));
}

/** The description used by more than half of a category's products, if any. */
export function sharedDescription(products: QrMenuProduct[]) {
  if (products.length < 2) return "";

  const counts = new Map<string, number>();
  for (const { description } of products) {
    if (description) counts.set(description, (counts.get(description) ?? 0) + 1);
  }
  const shared = Array.from(counts).find(([, count]) => count > products.length / 2);
  return shared?.[0] ?? "";
}

/**
 * Turn variant prices into shared columns so the labels are printed once.
 * Returns null when products do not all have the same variants.
 */
function priceColumns(products: QrMenuProduct[]) {
  const options = products.map(getQrMenuPriceOptions);
  const labels = (options[0] ?? []).map((option) => option.label);

  if (labels.length === 0 || labels.includes(null)) return null;
  const sameLabels = options.every(
    (row) => row.length === labels.length && row.every((option, i) => option.label === labels[i]),
  );
  if (!sameLabels) return null;

  const values = options.map((row) => row.map((option) => option.value));
  const rollIsSandwich =
    labels[0] === "Roll" && labels[1] === "Sandwich" && values.every(([a, b]) => a === b);

  return rollIsSandwich
    ? { labels: ["Roll or sandwich", ...labels.slice(2)] as string[], values: values.map((v) => v.slice(1)) }
    : { labels: labels as string[], values };
}

/** Keep the breakfast choices together instead of at the far end of the menu. */
const AFTER_BREAKFAST = ["create-your-own-breakfast", "alternative-breakfasts"];

export function orderQrCategories(categories: QrMenuCategory[]) {
  if (!categories.some((category) => category.slug === "breakfast")) return categories;

  const moved = AFTER_BREAKFAST.flatMap((slug) =>
    categories.filter((category) => category.slug === slug),
  );
  return categories
    .filter((category) => !AFTER_BREAKFAST.includes(category.slug))
    .flatMap((category) => (category.slug === "breakfast" ? [category, ...moved] : [category]));
}

export function buildQrMenuSection(category: QrMenuCategory): QrMenuSection {
  const { products } = category;
  const note = sharedDescription(products);
  const columns = priceColumns(products);

  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    note,
    priceLabels: columns?.labels ?? [],
    rows: products.map((product, index) => ({
      product,
      description:
        product.description === note || repeatsName(product.name, product.description)
          ? ""
          : product.description,
      prices: columns ? columns.values[index] : [],
    })),
  };
}

const DRINK_GROUPS = [
  { slug: "drinks-hot", name: "Hot Drinks" },
  { slug: "drinks-cold", name: "Cold Drinks" },
  { slug: "drinks-milkshakes", name: "Milkshakes" },
  { slug: "drinks-smoothies", name: "Smoothies" },
] as const;

const HOT_DRINK =
  /\b(tea|coffee|cappuccino|latte|mocha|espresso|americano|macchiato|cortado|flat white|hot|syrup|plant milk)\b/i;

/** The admin panel has one Drinks category, so the group comes from the drink's name. */
export function drinkGroupSlug(name: string): (typeof DRINK_GROUPS)[number]["slug"] {
  if (/milk\s?shake/i.test(name)) return "drinks-milkshakes";
  if (/smoothie/i.test(name)) return "drinks-smoothies";
  if (/\b(iced|cold)\b/i.test(name)) return "drinks-cold";
  return HOT_DRINK.test(name) ? "drinks-hot" : "drinks-cold";
}

/** Splits Drinks into its groups, leaving out any that are empty. */
export function splitDrinks(category: QrMenuCategory): QrMenuCategory[] {
  return DRINK_GROUPS.map((group) => ({
    ...category,
    ...group,
    id: group.slug,
    products: category.products.filter(({ name }) => drinkGroupSlug(name) === group.slug),
  })).filter((group) => group.products.length > 0);
}
