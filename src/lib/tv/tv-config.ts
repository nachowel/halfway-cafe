/** The three cafe TVs. `minName` keeps product names readable at that size. */
export const TV_SCREENS = {
  "1": {
    inches: 85,
    minName: 22,
    categorySlugs: [
      "breakfast",
      "omelettes",
      "pancakes-eggs",
      "lunch",
      "jacket-potatoes",
      "sides-extras",
    ],
    showPhotoCards: true,
    showDescriptions: true,
  },
  "2": {
    inches: 43,
    minName: 28,
    categorySlugs: ["sandwiches", "burgers"],
    showPhotoCards: false,
    showDescriptions: true,
  },
  "3": {
    inches: 43,
    minName: 28,
    categorySlugs: ["panini", "kids-menu", "drinks"],
    showPhotoCards: false,
    showDescriptions: false,
  },
} as const;

export type TvScreenId = keyof typeof TV_SCREENS;
export const TV_SCREEN_IDS = Object.keys(TV_SCREENS) as TvScreenId[];

export function isTvScreenId(value: unknown): value is TvScreenId {
  return TV_SCREEN_IDS.some((id) => id === value);
}

export function tvConfigKey(screen: TvScreenId) {
  return `tv_config:${screen}`;
}

export const TV_TEMPLATES = ["charcoal", "green", "black"] as const;
export const TV_ACCENTS = ["gold", "orange", "green"] as const;

export type TvTemplate = (typeof TV_TEMPLATES)[number];
export type TvAccent = (typeof TV_ACCENTS)[number];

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
  showLogo: boolean;
  showDescriptions: boolean;
  /** Shows the first products of the first category as cards with photos. */
  showPhotoCards: boolean;
}

export type TvConfigs = Record<TvScreenId, TvConfig>;

export function defaultTvConfig(screen: TvScreenId): TvConfig {
  const { categorySlugs, showPhotoCards, showDescriptions } = TV_SCREENS[screen];
  return {
    schemaVersion: 1,
    categorySlugs: [...categorySlugs],
    itemOrder: [],
    hiddenItemIds: [],
    template: "charcoal",
    accent: "gold",
    showLogo: true,
    showDescriptions,
    showPhotoCards,
  };
}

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

export function normalizeTvConfig(value: unknown, screen: TvScreenId): TvConfig {
  const defaults = defaultTvConfig(screen);
  if (typeof value !== "object" || value === null) return defaults;
  const input = value as Record<string, unknown>;

  return {
    schemaVersion: 1,
    categorySlugs: Array.isArray(input.categorySlugs)
      ? keyList(input.categorySlugs)
      : defaults.categorySlugs,
    itemOrder: keyList(input.itemOrder),
    hiddenItemIds: keyList(input.hiddenItemIds),
    template: pick(TV_TEMPLATES, input.template, defaults.template),
    accent: pick(TV_ACCENTS, input.accent, defaults.accent),
    showLogo: booleanOr(input.showLogo, defaults.showLogo),
    showDescriptions: booleanOr(input.showDescriptions, defaults.showDescriptions),
    showPhotoCards: booleanOr(input.showPhotoCards, defaults.showPhotoCards),
  };
}

export function parseTvConfig(value: string | null | undefined, screen: TvScreenId): TvConfig {
  if (!value) return defaultTvConfig(screen);
  try {
    return normalizeTvConfig(JSON.parse(value), screen);
  } catch {
    return defaultTvConfig(screen);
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
