import {
  getQrMenuPriceOptions,
  type QrMenuCategory,
  type QrMenuPriceOption,
  type QrMenuProduct,
} from "../qr-menu-data.ts";
import { SET_BREAKFAST_NOTE } from "../menu-notes.ts";
import {
  TV_COLUMN_COUNTS,
  TV_SCREENS,
  applyOrder,
  type TvConfig,
  type TvScreenId,
} from "./tv-config.ts";
import { categoryTarget, itemTarget, type TvPhoto, type TvPhotos } from "./tv-media.ts";
import { SAFETY, headingWidth, lineWidths, textWidth } from "./tv-text.ts";

/*
 * One fixed 1920x1080 board per TV: nothing pages, rotates or scrolls. Whole
 * categories are packed into equal columns with the largest text that fits.
 * Photos never decide where text goes: they fill the space beside it.
 * Whatever cannot fit at a readable size is reported in `omitted`.
 */

export const TV_BOARD = {
  header: 66,
  paddingX: 26,
  paddingTop: 6,
  paddingBottom: 10,
  columnGap: 36,
  cardGap: 12,
  cardPadding: 12,
  cardsMargin: 10,
  /** Between text and a photo beside it. */
  photoGap: 10,
} as const;

const CONTENT_WIDTH = 1920 - TV_BOARD.paddingX * 2;
const CONTENT_HEIGHT =
  1080 - TV_BOARD.header - TV_BOARD.paddingTop - TV_BOARD.paddingBottom;
const MAX_CARDS = 7;
const MAX_NAME = 44;

const PHOTOS_PER_SLOT = 3;
/** Width divided by height, for photos whose real shape is not known here. */
const PHOTO_RATIO = 1.35;
const STRIP_MIN = 110;
const STRIP_MAX = 190;
const STRIP_SLOTS = 3;
const MAX_SPOTS = 3;
/** Share of a column that descriptions may use before photos get the rest. */
const DESCRIPTION_PART = 0.73;
const RAIL_MAX_SLOTS = 5;
/** Part of a round plate image that is not transparent edge. */
const PLATE_PART = 0.91;
/** Stops the search for the best arrangement; the best one found is used. */
const MAX_STEPS = 20_000;

export interface TvBoardItem {
  id: string;
  name: string;
  description: string;
  prices: QrMenuPriceOption[];
}

export interface TvBoardCard extends TvBoardItem {
  photo: TvPhoto | null;
}

export type TvPriceLabel = NonNullable<QrMenuPriceOption["label"]>;

/** Position from the top left corner of its category, in design pixels. */
export interface TvPhotoSpot {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Photos that take turns here. */
  photos: TvPhoto[];
}

export interface TvBoardBlock {
  slug: string;
  name: string;
  /** Description shared by every item, shown once under the heading. */
  note: string;
  /** Price columns, for items sold as Roll, Sandwich or Baguette. */
  priceLabels: TvPriceLabel[];
  /** One list, or two side by side when every name is short. */
  lists: TvBoardItem[][];
  /** Photos for the first spot, which take turns. */
  photos: TvPhoto[];
  /** Photos left over for the other places. */
  sparePhotos: TvPhoto[];
  /** Height of the heading row, larger when the photo needs it. */
  headingBox: number;
  /** Photos in free space beside the text, largest first. */
  spots: TvPhotoSpot[];
  /** Photos in a column of their own, one group per frame. */
  rail: TvPhoto[][];
}

export interface TvBoardColumn {
  blocks: TvBoardBlock[];
  /** Extra space per row, in design pixels. */
  rowSpread: number;
  /** Extra space between categories, in design pixels. */
  gapSpread: number;
  /** Width of the text, when photos have a column of their own beside it. */
  listWidth: number | null;
  /** Small photos in space the text does not need. */
  strip: { height: number; slots: TvPhoto[][] } | null;
}

export interface TvBoard {
  cards: TvBoardCard[];
  /** Shown in the header when the cards are all set breakfasts. */
  cardsHeading: { name: string; note: string } | null;
  columns: TvBoardColumn[];
  /** Column widths in design pixels. */
  columnWidths: number[];
  metrics: TvBoardMetrics & TvCardMetrics;
  /** Categories that cannot fit on this screen at a readable size. */
  omitted: { slug: string; name: string }[];
}

type Sizing = Pick<TvConfig, "textSizes" | "photoSize">;

/** Every size follows from one base, so the text can grow or shrink to fit. */
function getMetrics(base: number, { textSizes, photoSize }: Sizing) {
  const heading = textSizes.heading / 100;
  const name = textSizes.name / 100;
  const description = textSizes.description / 100;
  const price = textSizes.price / 100;
  const photo = photoSize / 100;
  const px = (factor: number) => Math.round(base * factor);
  return {
    name: px(name),
    price: px(price),
    nameLine: px(1.16 * Math.max(name, price)),
    description: px(0.76 * description),
    descriptionLine: px(0.88 * description),
    heading: px(1.62 * heading),
    headingBox: px(1.58 * heading),
    headingMargin: px(0.12),
    noteBox: px(0.96 * description),
    rowPadding: px(0.16),
    priceColumn: px(2.95 * price),
    // Wide enough for the word "Sandwich" above the prices.
    tablePriceColumn: px(3.1 * Math.max(price, description)),
    tableLabelBox: px(description),
    listGap: px(1),
    blockGap: px(0.6),
    /** Smallest useful photo, and the largest beside a list. */
    photoMinWidth: px(3.5 * photo),
    photoMinHeight: px(2.6 * photo),
    photoMaxWidth: px(10.5 * photo),
    /** Space kept between the longest name and its price. */
    leader: px(1),
  };
}

export type TvBoardMetrics = ReturnType<typeof getMetrics>;

export function arrangeTvCategories(
  categories: QrMenuCategory[],
  config: Pick<TvConfig, "categorySlugs" | "itemOrder">,
): QrMenuCategory[] {
  return applyOrder(categories, (category) => category.slug, config.categorySlugs).map(
    (category) => ({
      ...category,
      products: applyOrder(category.products, (product) => product.id, config.itemOrder),
    }),
  );
}

const HOT_DRINK =
  /\b(tea|coffee|cappuccino|latte|mocha|espresso|americano|macchiato|cortado|flat white|hot)\b/i;
const COLD_DRINK = /\b(iced|cold)\b/i;

/** The menu has one drinks category, so the product name decides. */
export function isHotDrink(name: string) {
  return HOT_DRINK.test(name) && !COLD_DRINK.test(name);
}

function splitDrinks(category: QrMenuCategory): QrMenuCategory[] {
  if (category.slug !== "drinks") return [category];
  const part = (key: string, name: string, hot: boolean) => ({
    ...category,
    slug: `drinks-${key}`,
    name,
    products: category.products.filter((product) => isHotDrink(product.name) === hot),
  });
  const parts = [part("hot", "Hot Drinks", true), part("cold", "Cold Drinks", false)];
  return parts.every(({ products }) => products.length > 0) ? parts : [category];
}

export function selectTvCategories(
  categories: QrMenuCategory[],
  config: Pick<TvConfig, "categorySlugs" | "itemOrder" | "hiddenItemIds" | "splitDrinks">,
): QrMenuCategory[] {
  return arrangeTvCategories(categories, config)
    .filter((category) => config.categorySlugs.includes(category.slug))
    .map((category) => ({
      ...category,
      products: category.products.filter((product) => !config.hiddenItemIds.includes(product.id)),
    }))
    .filter((category) => category.products.length > 0)
    .flatMap((category) => (config.splitDrinks ? splitDrinks(category) : [category]));
}

const FILLER_WORDS = new Set(["a", "and", "classic", "served", "traditional", "with"]);

function words(text: string) {
  return text
    .toLowerCase()
    .replace(/1\/2/g, "half")
    .replace(/1\/4/g, "quarter")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((word) => !FILLER_WORDS.has(word));
}

/** "Plain burger." under "Plain Burger" tells a customer nothing. */
export function repeatsName({ name, description }: Pick<QrMenuProduct, "name" | "description">) {
  const known = new Set(words(name));
  return words(description).every((word) => known.has(word));
}

/** Words the category heading already says, as on the cafe's wall menu. */
const HEADING_WORDS: Record<string, RegExp> = {
  omelettes: / omelette$/i,
  sandwiches: / sandwich$/i,
  panini: / panini$/i,
  "jacket-potatoes": /^jacket potato (with )?/i,
};

export function shortName(name: string, categorySlug: string) {
  const heading = HEADING_WORDS[categorySlug];
  return (heading && name.replace(heading, "").trim()) || name;
}

function toItem(product: QrMenuProduct, slug: string, showDescription: boolean): TvBoardItem {
  return {
    id: product.id,
    name: shortName(product.name, slug),
    description: showDescription && !repeatsName(product) ? product.description : "",
    prices: getQrMenuPriceOptions(product),
  };
}

type PhotoSource = ReturnType<typeof createPhotoSource>;

/** Uploaded images come before website photos, for a product or a category. */
function createPhotoSource({ products, media, cutouts = {} }: TvPhotos, config: TvConfig) {
  const uploaded = (target: string): TvPhoto[] =>
    config.media
      .filter((entry) => entry.target === target)
      .flatMap(({ publicId, shape }) => {
        const url = media[publicId];
        return url ? [{ src: config.animate ? url.src : url.still, shape }] : [];
      });
  const website = (id: string): TvPhoto | null =>
    cutouts[id] ?? (products[id] ? { src: products[id], shape: "photo" } : null);
  return {
    category: (slug: string) => uploaded(categoryTarget(slug)),
    uploadedItem: (id: string) => uploaded(itemTarget(id)).slice(0, 1),
    item: (id: string) => uploaded(itemTarget(id))[0] ?? website(id),
  };
}

function toBlock(
  { slug, name, products }: QrMenuCategory,
  source: PhotoSource,
  showDescriptions: boolean,
): TvBoardBlock {
  const shared =
    products.length > 1 && products.every((item) => item.description === products[0].description);
  const items = products.map((product) => toItem(product, slug, showDescriptions && !shared));
  const unique = (photos: TvPhoto[]) =>
    photos.filter(({ src }, index) => photos.findIndex((photo) => photo.src === src) === index);
  const chosen = unique([
    ...source.category(slug),
    ...products.flatMap(({ id }) => source.uploadedItem(id)),
  ]);
  const website = unique(products.flatMap(({ id }) => source.item(id) ?? [])).filter(
    ({ src }) => !chosen.some((photo) => photo.src === src),
  );
  // Photos in a white frame look out of place next to ones without a background.
  const frameless = website.filter(({ shape }) => shape !== "photo");
  // The cafe's own photos come first.
  const others = [...(frameless.length > 0 ? frameless : website)].sort(
    (a, b) => Number(b.own ?? false) - Number(a.own ?? false),
  );
  // Images chosen by the admin are not mixed with website photos beside the heading.
  const heading = (chosen.length > 0 ? chosen : others).slice(0, PHOTOS_PER_SLOT);

  return {
    slug,
    name,
    note: showDescriptions && shared ? products[0].description : "",
    priceLabels: (["Roll", "Sandwich", "Baguette"] as const).filter((label) =>
      items.some((item) => item.prices.some((price) => price.label === label)),
    ),
    lists: [items],
    photos: heading,
    sparePhotos: [...chosen, ...others].filter((photo) => !heading.includes(photo)),
    headingBox: 0,
    spots: [],
    rail: [],
  };
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

interface PlacedBlock {
  block: TvBoardBlock;
  rows: number;
  height: number;
  /** Width the text needs to keep each price near its name. */
  listWidth: number;
}

/** One line of text, and the free space to the right of it. */
interface Line {
  height: number;
  left: number;
  right: number;
}

const getPrice = (item: TvBoardItem) => `£${item.prices[0]?.value.toFixed(2)}`;

function pricesWidth(block: TvBoardBlock, m: TvBoardMetrics) {
  return block.priceLabels.length * m.tablePriceColumn || m.priceColumn;
}

/**
 * The block as lines from top to bottom. `wrapSlack` is 1 to reserve height,
 * where one line too many is harmless.
 */
function getLines(
  block: TvBoardBlock,
  m: TvBoardMetrics,
  width: number,
  spread: number,
  wrapSlack = 1,
): Line[] {
  const table = block.priceLabels.length > 0;
  const nameSpace = width - pricesWidth(block, m) - m.leader / 2;
  const itemLines = (item: TvBoardItem): Line[] => {
    const padding = (m.rowPadding + spread) / 2;
    const price = table ? pricesWidth(block, m) : textWidth(getPrice(item), m.price);
    const names = lineWidths(item.name, m.name, nameSpace * wrapSlack).map((left, index) => ({
      height: m.nameLine + (index === 0 ? padding : 0),
      left,
      right: index === 0 ? width - price : width,
    }));
    const descriptions = item.description
      ? lineWidths(item.description, m.description, width * wrapSlack).map((left) => ({
          height: m.descriptionLine,
          left,
          right: width,
        }))
      : [];
    const all = [...names, ...descriptions];
    all[all.length - 1].height += padding;
    return all;
  };
  return [
    {
      height: block.headingBox + m.headingMargin,
      left: headingWidth(block.name, m.heading),
      right: width,
    },
    ...(block.note
      ? [{ height: m.noteBox, left: textWidth(block.note, m.description), right: width }]
      : []),
    ...(table
      ? [{ height: m.tableLabelBox, left: 0, right: width - pricesWidth(block, m) }]
      : []),
    ...(block.lists.length > 1
      ? block.lists[0].map(() => ({
          height: m.nameLine + m.rowPadding + spread,
          left: width,
          right: width,
        }))
      : block.lists[0].flatMap(itemLines)),
  ];
}

/**
 * The lines as the browser is expected to wrap them, for placing photos. With
 * the safety margin a name that just fits would count as two short lines, and
 * a photo would then cover its end.
 */
function getVisibleLines(block: TvBoardBlock, m: TvBoardMetrics, width: number, spread: number) {
  return getLines(block, m, width, spread, SAFETY);
}

type Spot = Omit<TvPhotoSpot, "photos">;

/** The largest photo that fits beside the text without touching it or another photo. */
function findSpot(lines: Line[], m: TvBoardMetrics, width: number, taken: Spot[] = []) {
  const maxWidth = Math.min(m.photoMaxWidth, width * 0.55);
  let best: Spot | null = null;
  let top = 0;
  lines.forEach((_, first) => {
    let height = 0;
    let left = 0;
    let right = width;
    for (const line of lines.slice(first)) {
      const lineTop = top + height;
      const overlaps = (spot: Spot) =>
        lineTop < spot.y + spot.height && lineTop + line.height > spot.y;
      if (taken.some(overlaps)) break;
      height += line.height;
      left = Math.max(left, line.left + TV_BOARD.photoGap);
      right = Math.min(right, line.right < width ? line.right - TV_BOARD.photoGap : width);
      const photoWidth = Math.min(right - left, height * PHOTO_RATIO, maxWidth);
      if (photoWidth < m.photoMinWidth || height < m.photoMinHeight) continue;
      if (best && photoWidth <= best.width) continue;
      const photoHeight = photoWidth / PHOTO_RATIO;
      best = {
        // Beside a heading it stays at the edge; among the rows it takes the middle.
        x: Math.round(first === 0 ? right - photoWidth : left + (right - left - photoWidth) / 2),
        y: Math.round(top + (height - photoHeight) / 2),
        width: Math.round(photoWidth),
        height: Math.round(photoHeight),
      };
    }
    top += lines[first].height;
  });
  return best as Spot | null;
}

/** One photo in each free space, so a list with many short names has several. */
function placePhotos(
  block: TvBoardBlock,
  spare: TvPhoto[],
  lines: Line[],
  m: TvBoardMetrics,
  width: number,
) {
  if (block.photos.length === 0) return [];
  const spots: Spot[] = [];
  while (spots.length < Math.min(MAX_SPOTS, spare.length + 1)) {
    const spot = findSpot(lines, m, width, spots);
    if (!spot) break;
    spots.push(spot);
  }
  const others = dealPhotos(spare, spots.length - 1);
  return spots.map((spot, index) => ({
    ...spot,
    photos: index === 0 ? block.photos : others[index - 1],
  }));
}

function placeBlock(block: TvBoardBlock, m: TvBoardMetrics, width: number): PlacedBlock {
  const items = block.lists.flat();
  const prices = pricesWidth(block, m);
  const widest = (texts: string[], size: number) =>
    Math.max(0, ...texts.map((text) => textWidth(text, size)));
  const nameWidth = widest(items.map((item) => item.name), m.name);
  const listWidth = Math.min(
    width,
    Math.ceil(
      Math.max(
        nameWidth + m.leader + prices,
        headingWidth(block.name, m.heading),
        textWidth(block.note, m.description),
        Math.min(widest(items.map((item) => item.description), m.description), width * DESCRIPTION_PART),
      ),
    ),
  );
  const hasRail = width - listWidth >= getRailWidth(m);

  const half = Math.ceil(items.length / 2);
  const twoLists =
    !hasRail &&
    block.priceLabels.length === 0 &&
    items.length > 5 &&
    items.every((item) => !item.description) &&
    nameWidth + m.leader / 2 + prices <= (width - m.listGap) / 2;

  // Descriptions wrap in the narrower width, so a photo column never adds height.
  const textSpace = hasRail ? listWidth : width;
  const placed = {
    ...block,
    lists: twoLists ? [items.slice(0, half), items.slice(half)] : [items],
    headingBox: m.headingBox,
  };
  if (!hasRail && placed.photos.length > 0) {
    if (!findSpot(getVisibleLines(placed, m, width, 0), m, width)) {
      // No free space: the heading row grows, unless the heading is too long.
      const beside = width - headingWidth(block.name, m.heading) - TV_BOARD.photoGap;
      if (beside >= m.photoMinWidth) placed.headingBox = m.photoMinHeight;
      else placed.photos = [];
    }
  }

  // A word cannot wrap, so a column narrower than one never fits.
  const longestWord = widest(items.flatMap((item) => item.name.split(/\s+/)), m.name);
  const wordFits = longestWord <= width - prices - m.leader / 2;
  return {
    block: placed,
    rows: placed.lists[0].length,
    listWidth,
    height: wordFits
      ? sum(getLines(placed, m, textSpace, 0).map((line) => line.height))
      : Number.POSITIVE_INFINITY,
  };
}

/** Narrowest column worth giving to photos. */
function getRailWidth(m: TvBoardMetrics) {
  return m.photoMinWidth * 1.25 + TV_BOARD.photoGap * 2;
}

/**
 * Finds the evenest way to stack whole categories in the columns, if any fits.
 * `placed` holds each category as it would be in each column.
 */
function packColumns(placed: PlacedBlock[][], columnCount: number, height: number, gap: number) {
  const least = placed.map((options) => Math.min(...options.map((block) => block.height)));
  if (sum(least) > columnCount * height) return null;
  let best: PlacedBlock[][] | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  let steps = 0;
  const columns: PlacedBlock[][] = [];
  const heights: number[] = [];

  function place(index: number) {
    if (steps++ > MAX_STEPS) return;
    if (index === placed.length) {
      const score = sum(heights.map((value) => value * value));
      if (columns.length === columnCount && score < bestScore) {
        bestScore = score;
        best = columns.map((column) => [...column]);
      }
      return;
    }
    columns.forEach((column, position) => {
      const block = placed[index][position];
      const added = gap + block.height;
      if (heights[position] + added > height) return;
      column.push(block);
      heights[position] += added;
      place(index + 1);
      column.pop();
      heights[position] -= added;
    });
    if (columns.length === columnCount) return;
    const block = placed[index][columns.length];
    if (block.height <= height) {
      columns.push([block]);
      heights.push(block.height);
      place(index + 1);
      columns.pop();
      heights.pop();
    }
  }

  place(0);
  return best as PlacedBlock[][] | null;
}

function getColumnWidths(count: number, config: TvConfig) {
  const available = CONTENT_WIDTH - TV_BOARD.columnGap * (count - 1);
  const weights = config.columnWidths.slice(0, count).map((weight) => (config.columns ? weight : 1));
  return weights.map((weight) => (available * weight) / sum(weights));
}

function columnHeight(column: PlacedBlock[], gap: number) {
  return sum(column.map((block) => block.height)) + (column.length - 1) * gap;
}

/** The largest text that fits, in the column count that leaves the least empty space. */
function arrange(blocks: TvBoardBlock[], height: number, minName: number, config: TvConfig) {
  const counts = config.columns ? [config.columns] : TV_COLUMN_COUNTS;
  for (let base = MAX_NAME; ; base -= 1) {
    const metrics = getMetrics(base, config);
    if (metrics.name < minName) return null;
    const options = counts.flatMap((count) => {
      const used = Math.min(count, blocks.length);
      const widths = getColumnWidths(used, config);
      const placed = blocks.map((block) =>
        widths.map((width) => placeBlock(block, metrics, width)),
      );
      const columns = packColumns(placed, used, height, metrics.blockGap);
      if (!columns) return [];
      const shortest = Math.min(...columns.map((column) => columnHeight(column, metrics.blockGap)));
      return [{ columns, metrics, shortest, widths }];
    });
    if (options.length > 0) {
      return options.reduce((best, option) => (option.shortest > best.shortest ? option : best));
    }
  }
}

/** Sizes of the photo cards, which keep the same height whatever else fits. */
function getCardMetrics(count: number, { textSizes, photoSize }: Sizing) {
  const width = (CONTENT_WIDTH - TV_BOARD.cardGap * (count - 1)) / Math.max(count, 1);
  const cardPhoto = Math.round(Math.min(2.1 * photoSize, width * 0.96));
  const cardPhotoArea = Math.round(cardPhoto * PLATE_PART);
  const cardPrice = Math.round(0.41 * textSizes.price);
  const cardName = Math.round(0.36 * textSizes.name);
  return {
    cardInner: width - TV_BOARD.cardPadding * 2,
    cardName,
    cardPrice,
    cardLine: Math.round(Math.max(cardPrice, cardName) * 1.08),
    cardDescription: Math.round(0.2 * textSizes.description),
    cardDescriptionLine: Math.round(0.225 * textSizes.description),
    cardPhoto,
    cardPhotoArea,
    /** The plate stands out above its card by this much. */
    cardOverhang: Math.round(cardPhotoArea * 0.46),
    cardsHeading: Math.round(0.5 * textSizes.heading),
    cardsNote: Math.round(0.23 * textSizes.description),
  };
}

export type TvCardMetrics = ReturnType<typeof getCardMetrics>;

function cardsHeight(cards: TvBoardCard[], m: TvCardMetrics) {
  if (cards.length === 0) return 0;
  const lines = Math.max(
    ...cards.map(({ description }) =>
      description ? lineWidths(description, m.cardDescription, m.cardInner).length : 0,
    ),
  );
  return (
    m.cardPhotoArea +
    m.cardLine +
    lines * m.cardDescriptionLine +
    TV_BOARD.cardPadding +
    TV_BOARD.cardsMargin
  );
}

const SET_BREAKFAST = /^set breakfast (\d+)$/i;

/** The set breakfasts under one heading, or else the first products as they are. */
function takeCards(products: QrMenuProduct[]) {
  const end = products.findIndex((product) => !SET_BREAKFAST.test(product.name.trim()));
  const sets = end === -1 ? products : products.slice(0, end);
  return sets.length > 0
    ? { products: sets.slice(0, MAX_CARDS), areSets: true }
    : { products: products.slice(0, MAX_CARDS), areSets: false };
}

/** Photo groups, one per frame, so no two frames show the same photo. */
function dealPhotos(photos: TvPhoto[], slotCount: number) {
  const slots: TvPhoto[][] = Array.from({ length: slotCount }, () => []);
  photos.slice(0, slotCount * PHOTOS_PER_SLOT).forEach((photo, index) => {
    slots[index % slotCount].push(photo);
  });
  return slots.filter((slot) => slot.length > 0);
}

function finishColumn(
  column: PlacedBlock[],
  m: TvBoardMetrics,
  height: number,
  width: number,
  photoSize: number,
): TvBoardColumn {
  const textWidthNeeded = Math.max(...column.map((block) => block.listWidth));
  const listWidth = width - textWidthNeeded >= getRailWidth(m) ? textWidthNeeded : null;
  let spare = height - columnHeight(column, m.blockGap);

  const railWidth = listWidth ? width - listWidth - TV_BOARD.photoGap * 2 : 0;
  const railSlots = ({ block, rows, height: blockHeight }: PlacedBlock, spread: number) => {
    const photos = [...block.photos, ...block.sparePhotos];
    const ratio = photos.every(({ shape }) => shape === "plate") ? 1 : PHOTO_RATIO;
    const slots = Math.round((blockHeight + rows * spread) / (railWidth / ratio + TV_BOARD.photoGap));
    return Math.min(Math.max(slots, 1), RAIL_MAX_SLOTS, photos.length);
  };

  let strip: TvBoardColumn["strip"] = null;
  // Only photos that have no frame of their own yet.
  const extraPhotos = column
    .flatMap((placed) =>
      listWidth
        ? [...placed.block.photos, ...placed.block.sparePhotos].slice(railSlots(placed, 0))
        : placed.block.sparePhotos,
    )
    .slice(0, STRIP_SLOTS);
  if (spare >= STRIP_MIN + m.blockGap && extraPhotos.length > 1) {
    const stripHeight = Math.min(Math.round((STRIP_MAX * photoSize) / 100), spare - m.blockGap);
    strip = { height: stripHeight, slots: extraPhotos.map((photo) => [photo]) };
    spare -= stripHeight + m.blockGap;
  }

  // Space for future products, shared out so that no column looks stretched.
  const rows = sum(column.map((block) => block.rows));
  const rowSpread = Math.min(Math.round(m.name * 0.3), Math.floor(spare / rows));
  spare -= rowSpread * rows;
  const gapSpread = Math.min(m.name, Math.floor(spare / Math.max(column.length - 1, 1)));

  const isFree = (photo: TvPhoto) => !strip || !extraPhotos.includes(photo);
  return {
    blocks: column.map((placed) => {
      const { block } = placed;
      const sparePhotos = block.sparePhotos.filter(isFree);
      if (!listWidth) {
        const lines = getVisibleLines(block, m, width, rowSpread);
        return { ...block, spots: placePhotos(block, sparePhotos, lines, m, width) };
      }
      return {
        ...block,
        headingBox: m.headingBox,
        rail: dealPhotos([...block.photos.filter(isFree), ...sparePhotos], railSlots(placed, rowSpread)),
      };
    }),
    listWidth,
    strip,
    rowSpread,
    gapSpread,
  };
}

export function buildTvBoard(
  screen: TvScreenId,
  categories: QrMenuCategory[],
  photos: TvPhotos,
  config: TvConfig,
): TvBoard | null {
  const source = createPhotoSource(photos, config);
  let selected = selectTvCategories(categories, config);
  if (selected.length === 0) return null;

  let cards: TvBoardCard[] = [];
  let cardsHeading: TvBoard["cardsHeading"] = null;
  if (config.showPhotoCards) {
    const [first, ...others] = selected;
    const { products, areSets } = takeCards(first.products);
    const used = new Set<string>();
    cards = products.map((product) => {
      const item = toItem(product, first.slug, config.showDescriptions);
      const name = areSets ? item.name.trim().replace(SET_BREAKFAST, "Set $1") : item.name;
      // A photo saved on two products can only be right for one of them.
      const photo = source.item(product.id);
      if (!photo || used.has(photo.src)) return { ...item, name, photo: null };
      used.add(photo.src);
      return { ...item, name, photo };
    });
    if (areSets) {
      cardsHeading = {
        name: "Set Breakfasts",
        note: config.showDescriptions ? SET_BREAKFAST_NOTE : "",
      };
    }
    const rest = first.products.slice(products.length);
    selected = rest.length > 0 ? [{ ...first, products: rest }, ...others] : others;
  }

  const blocks = selected.map((category) => toBlock(category, source, config.showDescriptions));
  const cardMetrics = getCardMetrics(cards.length, config);
  const height = CONTENT_HEIGHT - cardsHeight(cards, cardMetrics);
  const omitted: TvBoardBlock[] = [];
  const { minName } = TV_SCREENS[screen];
  let layout = arrange(blocks, height, minName, config);
  while (!layout && blocks.length > 0) {
    omitted.unshift(...blocks.splice(-1));
    layout = arrange(blocks, height, minName, config);
  }

  const metrics = layout?.metrics ?? getMetrics(minName, config);
  return {
    cards,
    cardsHeading,
    columns: (layout?.columns ?? []).map((column, index) =>
      finishColumn(column, metrics, height, layout!.widths[index], config.photoSize),
    ),
    columnWidths: layout?.widths ?? [],
    metrics: { ...metrics, ...cardMetrics },
    omitted: omitted.map(({ slug, name }) => ({ slug, name })),
  };
}

export function getBoardItemIds(board: TvBoard | null): string[] {
  if (!board) return [];
  return [
    ...board.cards.map((card) => card.id),
    ...board.columns.flatMap((column) =>
      column.blocks.flatMap((block) => block.lists.flat().map((item) => item.id)),
    ),
  ];
}

/** Every photo the board can show, to tell the admin which uploads are in use. */
export function getBoardPhotos(board: TvBoard | null): string[] {
  if (!board) return [];
  const shown = [
    ...board.cards.flatMap((card) => card.photo ?? []),
    ...board.columns.flatMap((column) => [
      ...column.blocks.flatMap((block) => [
        ...block.spots.flatMap((spot) => spot.photos),
        ...block.rail.flat(),
      ]),
      ...(column.strip?.slots.flat() ?? []),
    ]),
  ];
  return shown.map(({ src }) => src);
}
