export const TV_CONFIG_KEY = "tv_config:main";

export const TV_TEMPLATES = ["green-gold", "cream", "dark"] as const;
export const TV_ACCENTS = ["gold", "orange", "green"] as const;
export const TV_SIZES = ["s", "m", "l"] as const;

export type TvTemplate = (typeof TV_TEMPLATES)[number];
export type TvAccent = (typeof TV_ACCENTS)[number];
export type TvSize = (typeof TV_SIZES)[number];

/**
 * What one TV shows. The lists refer to the live menu and never replace it:
 * names, descriptions and prices always come from the database.
 */
export interface TvConfig {
  schemaVersion: 1;
  /** Categories on the board, in board order. Others are not shown. */
  categorySlugs: string[];
  /** Products listed here come first; the rest follow in website order. */
  itemOrder: string[];
  hiddenItemIds: string[];
  template: TvTemplate;
  accent: TvAccent;
  headingSize: TvSize;
  itemSize: TvSize;
  showLogo: boolean;
  showDescriptions: boolean;
  showQr: boolean;
}

export const DEFAULT_TV_CONFIG: TvConfig = {
  schemaVersion: 1,
  categorySlugs: ["breakfast", "omelettes", "burgers"],
  itemOrder: [],
  hiddenItemIds: [],
  template: "green-gold",
  accent: "gold",
  headingSize: "m",
  itemSize: "m",
  showLogo: true,
  showDescriptions: true,
  showQr: true,
};

const MAX_LIST_LENGTH = 1000;
const MAX_KEY_LENGTH = 100;

function isKey(value: unknown): value is string {
  return typeof value === "string" && value !== "" && value.length <= MAX_KEY_LENGTH;
}

function keyList(value: unknown): string[] {
  return Array.isArray(value)
    ? Array.from(new Set(value.filter(isKey))).slice(0, MAX_LIST_LENGTH)
    : [];
}

function pick<T>(options: readonly T[], value: unknown, fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function booleanOr(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeTvConfig(value: unknown): TvConfig {
  if (typeof value !== "object" || value === null) return DEFAULT_TV_CONFIG;

  const input = value as Record<string, unknown>;
  const defaults = DEFAULT_TV_CONFIG;

  return {
    schemaVersion: 1,
    categorySlugs: Array.isArray(input.categorySlugs)
      ? keyList(input.categorySlugs)
      : defaults.categorySlugs,
    itemOrder: keyList(input.itemOrder),
    hiddenItemIds: keyList(input.hiddenItemIds),
    template: pick(TV_TEMPLATES, input.template, defaults.template),
    accent: pick(TV_ACCENTS, input.accent, defaults.accent),
    headingSize: pick(TV_SIZES, input.headingSize, defaults.headingSize),
    itemSize: pick(TV_SIZES, input.itemSize, defaults.itemSize),
    showLogo: booleanOr(input.showLogo, defaults.showLogo),
    showDescriptions: booleanOr(input.showDescriptions, defaults.showDescriptions),
    showQr: booleanOr(input.showQr, defaults.showQr),
  };
}

export function parseTvConfig(value: string | null | undefined): TvConfig {
  if (!value) return DEFAULT_TV_CONFIG;
  try {
    return normalizeTvConfig(JSON.parse(value));
  } catch {
    return DEFAULT_TV_CONFIG;
  }
}

/** Listed entries first, in list order; the rest keep their original order. */
export function applyOrder<T>(entries: T[], keyOf: (entry: T) => string, order: string[]): T[] {
  const rank = new Map(order.map((key, index) => [key, index]));
  const rankOf = (entry: T) => rank.get(keyOf(entry)) ?? order.length;
  return [...entries].sort((left, right) => rankOf(left) - rankOf(right));
}

export function moveKey(keys: string[], key: string, offset: -1 | 1): string[] {
  const from = keys.indexOf(key);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= keys.length) return keys;
  const next = [...keys];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
