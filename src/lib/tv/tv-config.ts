import {
  categoryTarget,
  itemTarget,
  normalizeTvImage,
  normalizeTvMedia,
  normalizeTvVideo,
  type TvImage,
  type TvMedia,
  type TvVideo,
} from "./tv-media.ts";

/** The three cafe TVs. `minName` keeps product names readable at that size. */
export const TV_SCREENS = {
  "1": {
    inches: 85,
    minName: 20,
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

export const TV_TEMPLATES = ["petrol", "charcoal", "green", "black"] as const;
export const TV_ACCENTS = ["gold", "orange", "green"] as const;

export const TV_NAME_COLORS = ["white", "cream"] as const;
export const TV_PRICE_COLORS = ["gold", "yellow", "white"] as const;
export const TV_COLUMN_COUNTS = [2, 3, 4] as const;
export const TV_PHOTO_SIDES = ["right", "left"] as const;

export const TV_SPIN_DIRECTIONS = ["right", "left"] as const;
/** Movement of the smoke and light behind the menu. */
export const TV_SMOKE_SPEEDS = ["still", "slow", "normal", "fast"] as const;

export type TvSpinDirection = (typeof TV_SPIN_DIRECTIONS)[number];
export type TvSmokeSpeed = (typeof TV_SMOKE_SPEEDS)[number];
export type TvTemplate = (typeof TV_TEMPLATES)[number];
export type TvAccent = (typeof TV_ACCENTS)[number];
export type TvNameColor = (typeof TV_NAME_COLORS)[number];
export type TvPriceColor = (typeof TV_PRICE_COLORS)[number];

/** "both" alternates between the menu and one promotion at a time. */
export const TV_DISPLAY_MODES = ["menu", "slideshow", "both"] as const;
export type TvDisplayMode = (typeof TV_DISPLAY_MODES)[number];

/** A TV can show a finished picture instead of the live menu. */
export const TV_BOARD_MODES = ["live", "canva"] as const;
export type TvBoardMode = (typeof TV_BOARD_MODES)[number];
/** Time for one full turn of a plate on that picture; 0 is off. */
export const TV_CANVA_SPIN_SECONDS = [0, 60, 120] as const;
/** Which of the two pictures is on the screen; "both" lets them take turns. */
export const TV_CANVA_SHOWS = ["first", "second", "both"] as const;
/** How long each picture stays while they take turns. */
export const TV_CANVA_SWAP_MINUTES = [1, 5, 10, 30] as const;

export const TV_MENU_SECONDS = { min: 10, max: 900, default: 60 } as const;
/** How long one promotion stays. */
export const TV_SLIDE_SECONDS = { min: 5, max: 300, default: 30 } as const;

/** Percentages of the recommended design. */
export const TV_PERCENT = { min: 80, max: 130, default: 100 } as const;

/** How strongly the smoke or a background image shows. */
export const TV_STRENGTH = { min: 10, max: 100, default: 60 } as const;
/** Time for one full turn of a plate. */
export const TV_SPIN_SECONDS = { min: 15, max: 120, default: 45 } as const;

export interface TvTextSizes {
  heading: number;
  name: number;
  description: number;
  price: number;
}

/**
 * What one TV shows. The lists refer to the live menu and never replace it:
 * names, descriptions and prices always come from the database.
 */
export interface TvConfig {
  schemaVersion: 1;
  /** Always "menu" on TV 1, so the menu can never leave all three TVs. */
  displayMode: TvDisplayMode;
  /** How long the menu stays between promotions. */
  menuSeconds: number;
  /** Categories on the board, in board order. Others are not shown. */
  categorySlugs: string[];
  /** Products listed here come first; the rest follow in website order. */
  itemOrder: string[];
  hiddenItemIds: string[];
  template: TvTemplate;
  /** Colour of the category headings. */
  accent: TvAccent;
  nameColor: TvNameColor;
  priceColor: TvPriceColor;
  /** Null chooses the count that allows the largest text. */
  columns: (typeof TV_COLUMN_COUNTS)[number] | null;
  /** Relative width of each column, used when `columns` is set. */
  columnWidths: number[];
  /** Relative sizes; together they always fill the screen. */
  textSizes: TvTextSizes;
  photoSize: number;
  /** Side of the photo column, on TVs with room for one. */
  photoSide: (typeof TV_PHOTO_SIDES)[number];
  showLogo: boolean;
  showDescriptions: boolean;
  /** Shows the first products of the first category as cards with photos. */
  showPhotoCards: boolean;
  /** Lists hot and cold drinks under their own headings. */
  splitDrinks: boolean;
  /** Images uploaded for this TV. */
  media: TvMedia[];
  /** Off shows the first frame of every GIF and animated WebP. */
  animate: boolean;
  /** How long an image stays when several share one area. */
  photoSeconds: number;
  /** Turns the round plates on the photo cards. */
  spin: boolean;
  spinSeconds: number;
  spinDirection: TvSpinDirection;
  smoke: boolean;
  smokeSpeed: TvSmokeSpeed;
  smokeStrength: number;
  /** Uploaded image behind the menu. */
  backdrop: TvImage | null;
  backdropStrength: number;
  boardMode: TvBoardMode;
  /** Picture 1, and the optional Picture 2. */
  canvaImage: TvImage | null;
  canvaImage2: TvImage | null;
  canvaShow: (typeof TV_CANVA_SHOWS)[number];
  canvaSwapMinutes: (typeof TV_CANVA_SWAP_MINUTES)[number];
  /** Always 0 on TV 2 and TV 3, whose pictures have no plates to turn. */
  canvaSpinSeconds: (typeof TV_CANVA_SPIN_SECONDS)[number];
  /** Plays over the pictures on TV 2 or TV 3. Always null on TV 1. */
  canvaVideo: TvVideo | null;
}

export const TV_PHOTO_SECONDS = { min: 3, max: 60, default: 10 } as const;

export type TvConfigs = Record<TvScreenId, TvConfig>;

export function defaultTvConfig(screen: TvScreenId): TvConfig {
  const { categorySlugs, showPhotoCards, showDescriptions } = TV_SCREENS[screen];
  return {
    schemaVersion: 1,
    displayMode: "menu",
    menuSeconds: TV_MENU_SECONDS.default,
    categorySlugs: [...categorySlugs],
    itemOrder: [],
    hiddenItemIds: [],
    template: "petrol",
    accent: "green",
    nameColor: "white",
    priceColor: "gold",
    columns: null,
    columnWidths: Array(4).fill(TV_PERCENT.default),
    textSizes: {
      heading: TV_PERCENT.default,
      name: TV_PERCENT.default,
      description: TV_PERCENT.default,
      price: TV_PERCENT.default,
    },
    photoSize: TV_PERCENT.default,
    photoSide: "right",
    showLogo: true,
    showDescriptions,
    showPhotoCards,
    splitDrinks: true,
    media: [],
    animate: true,
    photoSeconds: TV_PHOTO_SECONDS.default,
    spin: true,
    spinSeconds: TV_SPIN_SECONDS.default,
    spinDirection: "right",
    smoke: true,
    smokeSpeed: "normal",
    smokeStrength: 85,
    backdrop: null,
    backdropStrength: TV_STRENGTH.default,
    boardMode: "live",
    canvaImage: null,
    canvaImage2: null,
    canvaShow: "first",
    canvaSwapMinutes: 1,
    canvaSpinSeconds: screen === "1" ? 120 : 0,
    canvaVideo: null,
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

function numberOr(value: unknown, range: { min: number; max: number; default: number }) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(range.max, Math.max(range.min, value))
    : range.default;
}

export function normalizeTvConfig(value: unknown, screen: TvScreenId): TvConfig {
  const defaults = defaultTvConfig(screen);
  if (typeof value !== "object" || value === null) return defaults;
  const input = value as Record<string, unknown>;
  const sizes = (input.textSizes ?? {}) as Record<string, unknown>;
  const widths = Array.isArray(input.columnWidths) ? input.columnWidths : [];
  // Settings saved before the petrol design have no smoke; charcoal was only their default.
  const isOldDefault = input.smoke === undefined && input.template === "charcoal";

  return {
    schemaVersion: 1,
    displayMode:
      screen === "1" ? "menu" : pick(TV_DISPLAY_MODES, input.displayMode, defaults.displayMode),
    menuSeconds: numberOr(input.menuSeconds, TV_MENU_SECONDS),
    categorySlugs: Array.isArray(input.categorySlugs)
      ? keyList(input.categorySlugs)
      : defaults.categorySlugs,
    itemOrder: keyList(input.itemOrder),
    hiddenItemIds: keyList(input.hiddenItemIds),
    template: isOldDefault
      ? defaults.template
      : pick(TV_TEMPLATES, input.template, defaults.template),
    accent: pick(TV_ACCENTS, input.accent, defaults.accent),
    nameColor: pick(TV_NAME_COLORS, input.nameColor, defaults.nameColor),
    priceColor: pick(TV_PRICE_COLORS, input.priceColor, defaults.priceColor),
    columns: pick([null, ...TV_COLUMN_COUNTS], input.columns, null),
    columnWidths: defaults.columnWidths.map((_, index) => numberOr(widths[index], TV_PERCENT)),
    textSizes: {
      heading: numberOr(sizes.heading, TV_PERCENT),
      name: numberOr(sizes.name, TV_PERCENT),
      description: numberOr(sizes.description, TV_PERCENT),
      price: numberOr(sizes.price, TV_PERCENT),
    },
    photoSize: numberOr(input.photoSize, TV_PERCENT),
    photoSide: pick(TV_PHOTO_SIDES, input.photoSide, defaults.photoSide),
    showLogo: booleanOr(input.showLogo, defaults.showLogo),
    showDescriptions: booleanOr(input.showDescriptions, defaults.showDescriptions),
    showPhotoCards: booleanOr(input.showPhotoCards, defaults.showPhotoCards),
    splitDrinks: booleanOr(input.splitDrinks, defaults.splitDrinks),
    media: normalizeTvMedia(input.media),
    animate: booleanOr(input.animate, defaults.animate),
    photoSeconds: numberOr(input.photoSeconds, TV_PHOTO_SECONDS),
    spin: booleanOr(input.spin, defaults.spin),
    spinSeconds: numberOr(input.spinSeconds, TV_SPIN_SECONDS),
    spinDirection: pick(TV_SPIN_DIRECTIONS, input.spinDirection, defaults.spinDirection),
    smoke: booleanOr(input.smoke, defaults.smoke),
    smokeSpeed: pick(TV_SMOKE_SPEEDS, input.smokeSpeed, defaults.smokeSpeed),
    smokeStrength: numberOr(input.smokeStrength, { ...TV_STRENGTH, default: defaults.smokeStrength }),
    backdrop: normalizeTvImage(input.backdrop),
    backdropStrength: numberOr(input.backdropStrength, TV_STRENGTH),
    boardMode: pick(TV_BOARD_MODES, input.boardMode, defaults.boardMode),
    canvaImage: normalizeTvImage(input.canvaImage),
    canvaImage2: normalizeTvImage(input.canvaImage2),
    canvaShow: pick(TV_CANVA_SHOWS, input.canvaShow, defaults.canvaShow),
    canvaSwapMinutes: pick(
      TV_CANVA_SWAP_MINUTES,
      input.canvaSwapMinutes,
      defaults.canvaSwapMinutes,
    ),
    canvaSpinSeconds:
      screen === "1"
        ? pick(TV_CANVA_SPIN_SECONDS, input.canvaSpinSeconds, defaults.canvaSpinSeconds)
        : 0,
    canvaVideo: screen === "1" ? null : normalizeTvVideo(input.canvaVideo),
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

/** The recommended design, keeping this TV's products, uploaded images and display mode. */
export function resetTvDesign(config: TvConfig, screen: TvScreenId): TvConfig {
  const { displayMode, menuSeconds, categorySlugs, itemOrder, hiddenItemIds, media, backdrop } =
    config;
  const { boardMode, canvaImage, canvaImage2, canvaShow, canvaSwapMinutes, canvaSpinSeconds } =
    config;
  const { canvaVideo } = config;
  return {
    ...defaultTvConfig(screen),
    displayMode,
    menuSeconds,
    categorySlugs,
    itemOrder,
    hiddenItemIds,
    media,
    backdrop,
    boardMode,
    canvaImage,
    canvaImage2,
    canvaShow,
    canvaSwapMinutes,
    canvaSpinSeconds,
    canvaVideo,
  };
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

/**
 * Shows a category on one TV, or on none. Its uploaded images and hidden
 * products follow it to the new TV.
 */
export function moveTvCategory(
  configs: TvConfigs,
  slug: string,
  itemIds: string[],
  screen: TvScreenId | null,
): TvConfigs {
  const targets = [
    ...itemIds.map(itemTarget),
    ...[slug, `${slug}-hot`, `${slug}-cold`].map(categoryTarget),
  ];
  const follows = ({ target }: TvMedia) => targets.includes(target);
  const isItem = (id: string) => itemIds.includes(id);
  const all = TV_SCREEN_IDS.map((id) => configs[id]);

  return Object.fromEntries(
    TV_SCREEN_IDS.map((id) => {
      const config = configs[id];
      const categorySlugs = config.categorySlugs.filter((entry) => entry !== slug);
      if (screen === null) return [id, { ...config, categorySlugs }];

      const here = id === screen;
      const media = config.media.filter((entry) => !follows(entry));
      const hiddenItemIds = config.hiddenItemIds.filter((entry) => !isItem(entry));
      return [
        id,
        {
          ...config,
          categorySlugs: here ? [...categorySlugs, slug] : categorySlugs,
          media: here ? [...media, ...all.flatMap((entry) => entry.media.filter(follows))] : media,
          hiddenItemIds: here
            ? [...hiddenItemIds, ...all.flatMap((entry) => entry.hiddenItemIds.filter(isItem))]
            : hiddenItemIds,
        },
      ];
    }),
  ) as TvConfigs;
}
