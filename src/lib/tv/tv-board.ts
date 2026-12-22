import {
  getQrMenuPriceOptions,
  type QrMenuCategory,
  type QrMenuPriceOption,
  type QrMenuProduct,
} from "../qr-menu-data.ts";
import { applyOrder, type TvConfig, type TvSize } from "./tv-config.ts";

/*
 * One fixed 1920x1080 board: nothing here pages, rotates or scrolls. The first
 * categories fill a wide area (items in two columns), the others a narrow one.
 * Text shrinks a little until everything fits; whatever still does not fit is
 * reported in `omitted` for the admin, never moved to a second page.
 */

export const TV_BOARD = {
  rail: 372,
  header: 114,
  paddingX: 40,
  paddingY: 26,
  columnGap: 36,
} as const;

export const TV_BODY_HEIGHT = 1080 - TV_BOARD.header - TV_BOARD.paddingY * 2;
const COLUMN_WIDTH =
  (1920 - TV_BOARD.rail - TV_BOARD.paddingX * 2 - TV_BOARD.columnGap * 2) / 3;
const WIDE_WIDTH = COLUMN_WIDTH * 2 + TV_BOARD.columnGap;

// Estimates lean high so text shrinks rather than clips.
const AVERAGE_CHARACTER_EM = 0.55;
const SIZE: Record<TvSize, number> = { s: 0.88, m: 1, l: 1.14 };
const MIN_SCALE = 0.8;
const SCALE_STEP = 0.02;
const MAX_ROW_SPREAD = 16;
const MIN_PHOTO_HEIGHT = 200;
const PHOTOS_PER_SLOT = 3;

export interface TvBoardItem {
  id: string;
  name: string;
  description: string;
  prices: QrMenuPriceOption[];
}

export type TvPriceLabel = NonNullable<QrMenuPriceOption["label"]>;

export interface TvBoardBlock {
  slug: string;
  name: string;
  /** Description shared by every item, shown once under the heading. */
  note: string;
  /** Price columns, for items sold as Roll, Sandwich or Baguette. */
  priceLabels: TvPriceLabel[];
  columns: TvBoardItem[][];
}

export interface TvBoardZone {
  blocks: TvBoardBlock[];
  /** Extra space per row, in design pixels. */
  rowSpread: number;
  /** Photos filling the space under the text; null when there is none. */
  photos: string[] | null;
}

export interface TvBoard {
  wide: TvBoardZone;
  narrow: TvBoardZone;
  railPhotos: string[][];
  metrics: TvBoardMetrics;
  /** Categories that cannot fit on this screen. */
  omitted: { slug: string; name: string }[];
}

function getMetrics(scale: number, headingSize: TvSize) {
  const px = (value: number) => Math.round(value * scale);
  const heading = px(46 * SIZE[headingSize]);
  return {
    name: px(30),
    nameLine: px(37),
    description: px(22),
    descriptionLine: px(27),
    price: px(31),
    note: px(22),
    noteBox: px(32),
    heading,
    headingBox: Math.round(heading * 1.2) + 8,
    headingGap: 6,
    rowPadding: px(11),
    priceColumn: px(114),
    tablePrice: px(28),
    tablePriceColumn: px(104),
    tableLabel: px(19),
    tableLabelBox: px(28),
    blockGap: 26,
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

export function selectTvCategories(
  categories: QrMenuCategory[],
  config: Pick<TvConfig, "categorySlugs" | "itemOrder" | "hiddenItemIds">,
): QrMenuCategory[] {
  return arrangeTvCategories(categories, config)
    .filter((category) => config.categorySlugs.includes(category.slug))
    .map((category) => ({
      ...category,
      products: category.products.filter((product) => !config.hiddenItemIds.includes(product.id)),
    }))
    .filter((category) => category.products.length > 0);
}

const FILLER_WORDS = new Set(["a", "and", "classic", "traditional", "with"]);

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

function toBlock(category: QrMenuCategory, showDescriptions: boolean): TvBoardBlock {
  const { products } = category;
  const shared =
    products.length > 1 && products.every((item) => item.description === products[0].description);
  const items = products.map((product) => ({
    id: product.id,
    name: product.name,
    description:
      showDescriptions && !shared && !repeatsName(product) ? product.description : "",
    prices: getQrMenuPriceOptions(product),
  }));

  return {
    slug: category.slug,
    name: category.name,
    note: showDescriptions && shared ? products[0].description : "",
    priceLabels: (["Roll", "Sandwich", "Baguette"] as const).filter((label) =>
      items.some((item) => item.prices.some((price) => price.label === label)),
    ),
    columns: [items],
  };
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

/** Wraps whole words, as the browser does. */
function lineCount(text: string, size: number, width: number) {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const wordWidth = (word.length + 1) * size * AVERAGE_CHARACTER_EM;
    if (used > 0 && used + wordWidth > width) {
      lines += 1;
      used = 0;
    }
    used += wordWidth;
  }
  return lines;
}

function rowHeight(item: TvBoardItem, m: TvBoardMetrics, width: number, priceColumns: number) {
  const nameWidth =
    width - (priceColumns > 0 ? priceColumns * m.tablePriceColumn : m.priceColumn);
  return (
    m.rowPadding +
    lineCount(item.name, m.name, nameWidth) * m.nameLine +
    (item.description
      ? lineCount(item.description, m.description, width) * m.descriptionLine
      : 0)
  );
}

/** Fills the first column to about half the total height, keeping menu order. */
function splitColumns(items: TvBoardItem[], heightOf: (item: TvBoardItem) => number) {
  const half = sum(items.map(heightOf)) / 2;
  let used = 0;
  const first = items.filter((item) => {
    const middle = used + heightOf(item) / 2;
    used += heightOf(item);
    return middle <= half;
  });
  return [first, items.slice(first.length)].filter((column) => column.length > 0);
}

function placeBlock(block: TvBoardBlock, m: TvBoardMetrics, wide: boolean) {
  const priceColumns = block.priceLabels.length;
  const split = wide && priceColumns === 0;
  const width = wide && !split ? WIDE_WIDTH : COLUMN_WIDTH;
  const heightOf = (item: TvBoardItem) => rowHeight(item, m, width, priceColumns);
  const items = block.columns.flat();
  const columns = split ? splitColumns(items, heightOf) : [items];

  return {
    block: { ...block, columns },
    rows: Math.max(...columns.map((column) => column.length)),
    height:
      m.headingBox +
      m.headingGap +
      (block.note ? m.noteBox : 0) +
      (priceColumns > 0 ? m.tableLabelBox : 0) +
      Math.max(...columns.map((column) => sum(column.map(heightOf)))),
  };
}

function arrange(blocks: TvBoardBlock[], m: TvBoardMetrics) {
  const zones = [true, false].map((wide) => ({
    wide,
    used: -m.blockGap,
    rows: 0,
    blocks: [] as TvBoardBlock[],
  }));
  const omitted: TvBoardBlock[] = [];

  for (const block of blocks) {
    const zone = zones.find((candidate) => {
      const placed = placeBlock(block, m, candidate.wide);
      const used = candidate.used + m.blockGap + placed.height;
      if (used > TV_BODY_HEIGHT) return false;
      candidate.used = used;
      candidate.rows += placed.rows;
      candidate.blocks.push(placed.block);
      return true;
    });
    if (!zone) omitted.push(block);
  }
  return { zones, omitted };
}

export function buildTvBoard(
  categories: QrMenuCategory[],
  photos: Record<string, string[]>,
  config: TvConfig,
): TvBoard | null {
  const selected = selectTvCategories(categories, config);
  if (selected.length === 0) return null;
  const blocks = selected.map((category) => toBlock(category, config.showDescriptions));

  let scale = SIZE[config.itemSize];
  let metrics = getMetrics(scale, config.headingSize);
  let layout = arrange(blocks, metrics);
  while (layout.omitted.length > 0 && scale - SCALE_STEP >= MIN_SCALE) {
    scale -= SCALE_STEP;
    const smaller = getMetrics(scale, config.headingSize);
    const attempt = arrange(blocks, smaller);
    // Smaller text is only worth it when it lets another category in.
    if (attempt.omitted.length < layout.omitted.length) {
      metrics = smaller;
      layout = attempt;
    }
  }

  const hasPhotoSpace = layout.zones.map(
    (zone) => TV_BODY_HEIGHT - zone.used - metrics.blockGap >= MIN_PHOTO_HEIGHT,
  );
  const railSlots = config.showQr ? 2 : 3;
  const slots = dealPhotos(
    selected.map((category) => photos[category.slug] ?? []),
    railSlots + hasPhotoSpace.filter(Boolean).length,
  );
  const railPhotos = slots.splice(0, railSlots);

  const [wide, narrow] = layout.zones.map((zone, index): TvBoardZone => {
    const spare = Math.floor((TV_BODY_HEIGHT - zone.used) / Math.max(1, zone.rows));
    return {
      blocks: zone.blocks,
      photos: hasPhotoSpace[index] ? (slots.shift() ?? []) : null,
      rowSpread: hasPhotoSpace[index] ? 0 : Math.min(MAX_ROW_SPREAD, spare),
    };
  });

  return {
    wide,
    narrow,
    railPhotos,
    metrics,
    omitted: layout.omitted.map(({ slug, name }) => ({ slug, name })),
  };
}

/** Mixes the categories and gives every slot its own photos. */
function dealPhotos(groups: string[][], slotCount: number) {
  const longest = Math.max(0, ...groups.map((group) => group.length));
  const pool = Array.from({ length: longest }, (_, index) =>
    groups.flatMap((group) => group[index] ?? []),
  ).flat();
  const slots: string[][] = Array.from({ length: slotCount }, () => []);
  pool.slice(0, slotCount * PHOTOS_PER_SLOT).forEach((photo, index) => {
    slots[index % slotCount].push(photo);
  });
  return slots;
}
