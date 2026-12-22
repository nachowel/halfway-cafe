import {
  getQrMenuPriceOptions,
  type QrMenuCategory,
  type QrMenuPriceOption,
  type QrMenuProduct,
} from "../qr-menu-data.ts";
import type { TvConfig } from "./tv-config.ts";

/**
 * Sizes on the 1920x1080 design canvas. They mirror `TvStage.module.css`;
 * change both together. Text estimates lean high so rows are moved to another
 * page rather than clipped.
 */
export const TV_LAYOUT = {
  pageHeight: 992,
  columnTextWidth: 562,
  tableTextWidth: 880,
  nameSize: 34,
  nameLine: 42,
  descriptionSize: 24,
  descriptionLine: 30,
  rowPadding: 18,
  tableRowPadding: 16,
  heading: 88,
  note: 36,
  blockGap: 36,
  tableLabels: 40,
  maxRowSpread: 32,
} as const;

const AVERAGE_CHARACTER_EM = 0.56;
const COLUMNS_PER_PAGE = 2;

export interface TvMenuItem {
  id: string;
  name: string;
  description: string;
  prices: QrMenuPriceOption[];
}

export interface TvMenuBlock {
  key: string;
  name: string;
  /** Description shared by every item, shown once under the heading. */
  note: string;
  continued: boolean;
  items: TvMenuItem[];
}

export type TvPriceLabel = NonNullable<QrMenuPriceOption["label"]>;

export type TvMenuPage = {
  /** Extra space per row, in design pixels, so short pages still fill the screen. */
  rowSpread: number;
} & (
  | { layout: "columns"; columns: TvMenuBlock[][] }
  | { layout: "table"; block: TvMenuBlock; priceLabels: TvPriceLabel[] }
);

export function filterTvCategories(
  categories: QrMenuCategory[],
  config: Pick<TvConfig, "categorySlugs" | "hiddenItemIds">,
): QrMenuCategory[] {
  const hidden = new Set(config.hiddenItemIds);

  return categories
    .filter(
      (category) =>
        config.categorySlugs.length === 0 || config.categorySlugs.includes(category.slug),
    )
    .map((category) => ({
      ...category,
      products: category.products.filter((product) => !hidden.has(product.id)),
    }))
    .filter((category) => category.products.length > 0);
}

function sharedDescription(products: QrMenuProduct[]) {
  const first = products[0].description;
  return products.length > 1 && products.every((product) => product.description === first)
    ? first
    : "";
}

function textWidth(text: string, size: number) {
  return text.length * size * AVERAGE_CHARACTER_EM;
}

/** Wraps whole words, as the browser does. */
function lineCount(text: string, size: number, width: number) {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const wordWidth = textWidth(`${word} `, size);
    if (used > 0 && used + wordWidth > width) {
      lines += 1;
      used = 0;
    }
    used += wordWidth;
  }
  return lines;
}

export function estimateColumnRow(item: TvMenuItem) {
  const L = TV_LAYOUT;
  return (
    L.rowPadding +
    lineCount(item.name, L.nameSize, L.columnTextWidth) * L.nameLine +
    (item.description
      ? lineCount(item.description, L.descriptionSize, L.columnTextWidth) * L.descriptionLine
      : 0)
  );
}

/** Table rows keep the name and description on one line while they fit. */
export function estimateTableRow(item: TvMenuItem) {
  const L = TV_LAYOUT;
  const width =
    textWidth(item.name, L.nameSize) + textWidth(item.description, L.descriptionSize);
  return L.tableRowPadding + Math.max(1, Math.ceil(width / L.tableTextWidth)) * L.nameLine;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function headingHeight(block: Pick<TvMenuBlock, "note">) {
  return TV_LAYOUT.heading + (block.note ? TV_LAYOUT.note : 0);
}

export function estimateBlock(block: TvMenuBlock) {
  return headingHeight(block) + sum(block.items.map(estimateColumnRow));
}

function rowSpread(height: number, rows: number) {
  const spare = (TV_LAYOUT.pageHeight - height) / rows;
  return Math.max(0, Math.min(TV_LAYOUT.maxRowSpread, Math.floor(spare)));
}

function columnHeight(column: TvMenuBlock[]) {
  return sum(column.map(estimateBlock)) + (column.length - 1) * TV_LAYOUT.blockGap;
}

/** Split items into consecutive groups that each fit the available height. */
function chunkItems(
  items: TvMenuItem[],
  available: number,
  rowHeight: (item: TvMenuItem) => number,
) {
  const chunks: TvMenuItem[][] = [];
  let used = Number.POSITIVE_INFINITY;

  for (const item of items) {
    const height = rowHeight(item);
    if (used + height > available) {
      chunks.push([]);
      used = 0;
    }
    chunks[chunks.length - 1].push(item);
    used += height;
  }
  return chunks;
}

function withItems(block: TvMenuBlock, items: TvMenuItem[], index: number): TvMenuBlock {
  return { ...block, key: `${block.key}:${index}`, continued: index > 0, items };
}

/** A page holding a single category fills both columns evenly. */
function balancePage(columns: TvMenuBlock[][]): TvMenuBlock[][] {
  const blocks = columns.flat();
  const [first] = blocks;
  const items = blocks.flatMap((block) => block.items);
  const singleCategory = blocks.slice(1).every((block) => block.continued);
  if (!singleCategory || items.length < 2) return columns;

  const middle = Math.ceil(items.length / 2);
  const balanced = [
    [{ ...first, items: items.slice(0, middle) }],
    [{ ...first, key: `${first.key}:rest`, continued: true, items: items.slice(middle) }],
  ];
  return balanced.every(([block]) => estimateBlock(block) <= TV_LAYOUT.pageHeight)
    ? balanced
    : columns;
}

export function buildTvMenuPages(
  categories: QrMenuCategory[],
  config: Pick<TvConfig, "categorySlugs" | "hiddenItemIds" | "showDescriptions">,
): TvMenuPage[] {
  const pages: TvMenuPage[] = [];
  let columns: TvMenuBlock[][] = [];
  let used = 0;

  function flush() {
    if (columns.length > 0) {
      const balanced = balancePage(columns);
      pages.push({
        layout: "columns",
        columns: balanced,
        rowSpread: Math.min(
          ...balanced.map((column) =>
            rowSpread(columnHeight(column), sum(column.map((block) => block.items.length))),
          ),
        ),
      });
    }
    columns = [];
    used = 0;
  }

  function startColumn(block: TvMenuBlock) {
    if (columns.length === COLUMNS_PER_PAGE) flush();
    columns.push([block]);
    used = estimateBlock(block);
  }

  for (const category of filterTvCategories(categories, config)) {
    const note = config.showDescriptions ? sharedDescription(category.products) : "";
    const block: TvMenuBlock = {
      key: category.id,
      name: category.name,
      note,
      continued: false,
      items: category.products.map((product) => ({
        id: product.id,
        name: product.name,
        description: config.showDescriptions && !note ? product.description : "",
        prices: getQrMenuPriceOptions(product),
      })),
    };

    const priceLabels = (["Roll", "Sandwich", "Baguette"] as const).filter((label) =>
      block.items.some((item) => item.prices.some((price) => price.label === label)),
    );

    if (priceLabels.length > 0) {
      flush();
      const available = TV_LAYOUT.pageHeight - headingHeight(block) - TV_LAYOUT.tableLabels;
      chunkItems(block.items, available, estimateTableRow).forEach((items, index) => {
        const header = TV_LAYOUT.pageHeight - available;
        pages.push({
          layout: "table",
          block: withItems(block, items, index),
          priceLabels,
          rowSpread: rowSpread(header + sum(items.map(estimateTableRow)), items.length),
        });
      });
      continue;
    }

    const height = estimateBlock(block);
    if (columns.length > 0 && used + TV_LAYOUT.blockGap + height <= TV_LAYOUT.pageHeight) {
      columns[columns.length - 1].push(block);
      used += TV_LAYOUT.blockGap + height;
    } else if (height <= TV_LAYOUT.pageHeight) {
      startColumn(block);
    } else {
      flush();
      const available = TV_LAYOUT.pageHeight - headingHeight(block);
      chunkItems(block.items, available, estimateColumnRow).forEach((items, index) => {
        startColumn(withItems(block, items, index));
      });
    }
  }

  flush();
  return pages;
}
