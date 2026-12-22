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
import { categoryTarget, itemTarget, type TvPhotos } from "./tv-media.ts";

/*
 * One fixed 1920x1080 board per TV: nothing pages, rotates or scrolls. Whole
 * categories are packed into equal columns with the largest text that fits.
 * Whatever cannot fit at a readable size is reported in `omitted`.
 */

export const TV_BOARD = {
  header: 60,
  paddingX: 28,
  paddingTop: 14,
  paddingBottom: 16,
  columnGap: 40,
  cardGap: 12,
  cardPadding: 10,
  cardPhotoGap: 10,
  cardsHeadingMargin: 6,
  cardsMargin: 14,
  leaderBefore: 12,
  leaderAfter: 6,
  headingGap: 12,
} as const;

const CONTENT_WIDTH = 1920 - TV_BOARD.paddingX * 2;
const CONTENT_HEIGHT =
  1080 - TV_BOARD.header - TV_BOARD.paddingTop - TV_BOARD.paddingBottom;
const MAX_CARDS = 7;
const MAX_NAME = 42;

// Text estimates lean high so text shrinks rather than clips.
const NAME_EM = 0.52;
const DESCRIPTION_EM = 0.48;
const HEADING_EM = 0.56;
const PHOTOS_PER_SLOT = 3;
const STRIP_MIN = 130;
const STRIP_MAX = 190;
const STRIP_SLOTS = 3;
/** Stops the search for the best arrangement; the best one found is used. */
const MAX_STEPS = 20_000;

export interface TvBoardItem {
  id: string;
  name: string;
  description: string;
  prices: QrMenuPriceOption[];
}

export interface TvBoardCard extends TvBoardItem {
  photo: string | null;
}

export type TvPriceLabel = NonNullable<QrMenuPriceOption["label"]>;

export interface TvBoardBlock {
  slug: string;
  name: string;
  /** Description shared by every item, shown once under the heading. */
  note: string;
  /** Price columns, for items sold as Roll, Sandwich or Baguette. */
  priceLabels: TvPriceLabel[];
  /** One list, or two side by side when every name is short. */
  lists: TvBoardItem[][];
  /** Photos that take turns beside the heading. */
  photos: string[];
  /** Photos left over for a strip under the text. */
  sparePhotos: string[];
}

export interface TvBoardColumn {
  blocks: TvBoardBlock[];
  /** Extra space per row, in design pixels. */
  rowSpread: number;
  /** Small photos in space the text does not need. */
  strip: { height: number; slots: string[][] } | null;
}

export interface TvBoard {
  cards: TvBoardCard[];
  /** Shown above the cards when they are all set breakfasts. */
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
    nameLine: px(1.18 * Math.max(name, price)),
    description: px(0.76 * description),
    descriptionLine: px(0.92 * description),
    heading: px(1.42 * heading),
    headingBox: px(Math.max(1.95 * photo, 1.6 * heading)),
    headingMargin: px(0.2),
    headingPhoto: px(3.7 * photo),
    headingPhotoHeight: px(1.95 * photo),
    noteBox: px(description),
    rowPadding: px(0.24),
    priceColumn: px(3.3 * price),
    // Wide enough for the word "Sandwich" above the prices.
    tablePriceColumn: px(3.5 * Math.max(price, description)),
    tableLabelBox: px(description),
    listGap: px(1),
    blockGap: px(0.7),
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
function createPhotoSource({ products, media }: TvPhotos, config: TvConfig) {
  const uploaded = (target: string) =>
    config.media
      .filter((entry) => entry.target === target)
      .flatMap(({ publicId }) => media[publicId] ?? [])
      .map((url) => (config.animate ? url.src : url.still));
  return {
    category: (slug: string) => uploaded(categoryTarget(slug)),
    uploadedItem: (id: string) => uploaded(itemTarget(id)).slice(0, 1),
    item: (id: string) => uploaded(itemTarget(id))[0] ?? products[id] ?? null,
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
  const unique = (photos: string[]) => Array.from(new Set(photos));
  const chosen = unique([
    ...source.category(slug),
    ...products.flatMap(({ id }) => source.uploadedItem(id)),
  ]);
  const others = unique(products.flatMap(({ id }) => source.item(id) ?? [])).filter(
    (photo) => !chosen.includes(photo),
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
  };
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

/** Wraps whole words, as the browser does. */
export function lineCount(text: string, characterWidth: number, width: number) {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const wordWidth = word.length * characterWidth;
    if (used > 0 && used + characterWidth + wordWidth > width) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? characterWidth : 0) + wordWidth;
  }
  return lines;
}

interface PlacedBlock {
  block: TvBoardBlock;
  rows: number;
  height: number;
}

function placeBlock(block: TvBoardBlock, m: TvBoardMetrics, width: number): PlacedBlock {
  const items = block.lists.flat();
  const priceColumns = block.priceLabels.length;
  const leader = TV_BOARD.leaderBefore + TV_BOARD.leaderAfter;
  const nameWidth =
    width - leader - (priceColumns ? priceColumns * m.tablePriceColumn : m.priceColumn);
  const nameLines = (text: string, available: number) =>
    lineCount(text, m.name * NAME_EM, available);

  const half = Math.ceil(items.length / 2);
  const halfNameWidth = (width - m.listGap) / 2 - leader - m.priceColumn;
  const twoLists =
    priceColumns === 0 &&
    items.length > 5 &&
    items.every((item) => !item.description && nameLines(item.name, halfNameWidth) === 1) &&
    items.every((item) => item.name.length * m.name * NAME_EM <= halfNameWidth);

  // A long heading keeps its words and gives up the photo beside it.
  const headingWidth = block.name.length * m.heading * HEADING_EM;
  const roomForPhoto = headingWidth + TV_BOARD.headingGap + m.headingPhoto <= width;

  const lists = twoLists ? [items.slice(0, half), items.slice(half)] : [items];
  const rowHeight = (item: TvBoardItem) =>
    m.rowPadding +
    (twoLists ? 1 : nameLines(item.name, nameWidth)) * m.nameLine +
    (item.description
      ? lineCount(item.description, m.description * DESCRIPTION_EM, width) * m.descriptionLine
      : 0);

  // A word cannot wrap, so a column narrower than one never fits.
  const longestWord = Math.max(
    ...items.flatMap((item) => item.name.split(/\s+/).map((word) => word.length)),
  );
  const wordFits = longestWord * m.name * NAME_EM <= nameWidth;

  return {
    block: { ...block, lists, photos: roomForPhoto ? block.photos : [] },
    rows: lists[0].length,
    height: wordFits
      ? m.headingBox +
        m.headingMargin +
        (block.note ? m.noteBox : 0) +
        (priceColumns > 0 ? m.tableLabelBox : 0) +
        sum(lists[0].map(rowHeight))
      : Number.POSITIVE_INFINITY,
  };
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
  const inner =
    (CONTENT_WIDTH - TV_BOARD.cardGap * (count - 1)) / Math.max(count, 1) -
    TV_BOARD.cardPadding * 2;
  const cardPrice = Math.round(0.38 * textSizes.price);
  return {
    cardInner: inner,
    cardName: Math.round(0.3 * textSizes.name),
    cardPrice,
    cardDescription: Math.round(0.18 * textSizes.description),
    cardDescriptionLine: Math.round(0.21 * textSizes.description),
    // Leaves room for a price such as £10.90 beside the photo.
    cardPhoto: Math.round(
      Math.min(1.04 * photoSize, inner - TV_BOARD.cardPhotoGap - cardPrice * 2.75),
    ),
    cardsHeading: Math.round(0.34 * textSizes.heading),
    cardsHeadingBox: Math.round(0.42 * textSizes.heading),
    cardsNote: Math.round(0.2 * textSizes.description),
  };
}

export type TvCardMetrics = ReturnType<typeof getCardMetrics>;

function cardsHeight(cards: TvBoardCard[], hasHeading: boolean, m: TvCardMetrics) {
  if (cards.length === 0) return 0;
  const lines = Math.max(
    ...cards.map((card) =>
      card.description ? lineCount(card.description, m.cardDescription * DESCRIPTION_EM, m.cardInner) : 0,
    ),
  );
  return (
    (hasHeading ? m.cardsHeadingBox + TV_BOARD.cardsHeadingMargin : 0) +
    TV_BOARD.cardPadding * 2 +
    m.cardPhoto +
    (lines > 0 ? 6 + lines * m.cardDescriptionLine : 0) +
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
function dealPhotos(photos: string[], slotCount: number) {
  const slots: string[][] = Array.from({ length: slotCount }, () => []);
  photos.slice(0, slotCount * PHOTOS_PER_SLOT).forEach((photo, index) => {
    slots[index % slotCount].push(photo);
  });
  return slots.filter((slot) => slot.length > 0);
}

function finishColumn(
  column: PlacedBlock[],
  m: TvBoardMetrics,
  height: number,
  photoSize: number,
): TvBoardColumn {
  let spare = height - columnHeight(column, m.blockGap);

  let strip: TvBoardColumn["strip"] = null;
  const extraPhotos = column.flatMap(({ block }) => block.sparePhotos);
  if (spare >= STRIP_MIN + m.blockGap && extraPhotos.length >= STRIP_SLOTS) {
    const stripHeight = Math.min(Math.round((STRIP_MAX * photoSize) / 100), spare - m.blockGap);
    strip = { height: stripHeight, slots: dealPhotos(extraPhotos, STRIP_SLOTS) };
    spare -= stripHeight + m.blockGap;
  }

  const rows = sum(column.map((block) => block.rows));
  return {
    blocks: column.map(({ block }) => block),
    strip,
    rowSpread: Math.min(Math.round(m.name * 0.5), Math.floor(spare / rows)),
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
      if (!photo || used.has(photo)) return { ...item, name, photo: null };
      used.add(photo);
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
  const height = CONTENT_HEIGHT - cardsHeight(cards, cardsHeading !== null, cardMetrics);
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
    columns: (layout?.columns ?? []).map((column) =>
      finishColumn(column, metrics, height, config.photoSize),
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
  return [
    ...board.cards.flatMap((card) => card.photo ?? []),
    ...board.columns.flatMap((column) => [
      ...column.blocks.flatMap((block) => block.photos),
      ...(column.strip?.slots.flat() ?? []),
    ]),
  ];
}
