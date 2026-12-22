import {
  formatQrMenuPrice,
  getQrMenuPriceOptions,
  type QrMenuCategory,
  type QrMenuProduct,
} from "../qr-menu-data.ts";
import { lineCount } from "./tv-board.ts";
import { TV_SLIDE_SECONDS, type TvConfigs, type TvScreenId } from "./tv-config.ts";
import { normalizeTvImage, type TvImage, type TvPhotos } from "./tv-media.ts";
import type { TvTurns } from "./tv-show.ts";

/*
 * Full-screen promotions for TV 2 and TV 3. One list serves both TVs. It never
 * holds the price of a menu product: that always comes from the live menu.
 */

export const TV_PROMOTIONS_KEY = "tv_promotions";

export const TV_PROMOTION_TEMPLATES = ["new", "special", "try", "offer"] as const;
export type TvPromotionTemplate = (typeof TV_PROMOTION_TEMPLATES)[number];

export const TV_PROMOTION_HEADLINES: Record<TvPromotionTemplate, string> = {
  new: "New on the Menu",
  special: "Today's Special",
  try: "Try Something New",
  offer: "Food & Drink Promotion",
};

/** The TVs that may leave the menu. TV 1 never does. */
export const TV_PROMOTION_SCREENS = ["2", "3"] as const satisfies readonly TvScreenId[];
export type TvPromotionScreen = (typeof TV_PROMOTION_SCREENS)[number];

export const TV_PROMOTION_LIMITS = { title: 40, subtitle: 60, description: 140 } as const;
const MAX_PROMOTIONS = 50;
const MAX_PRICE = 999;

export interface TvPromotion {
  id: string;
  active: boolean;
  template: TvPromotionTemplate;
  /** The menu product it advertises, or null for the cafe's own text. */
  itemId: string | null;
  /** Empty uses the product name. */
  title: string;
  subtitle: string;
  /** Empty uses the product description. */
  description: string;
  /** Shows the live menu price of the product. */
  showMenuPrice: boolean;
  /** Only used without a product. */
  price: number | null;
  /** An uploaded image comes first, then the photo of `photoItemId`, then of the product. */
  image: TvImage | null;
  photoItemId: string | null;
  screens: TvPromotionScreen[];
  seconds: number;
  /** Cafe time as "2026-12-24T09:00". */
  startsAt: string | null;
  endsAt: string | null;
}

/** What a TV draws. */
export interface TvPromotionView
  extends Pick<
    TvPromotion,
    "id" | "template" | "subtitle" | "description" | "seconds" | "startsAt" | "endsAt" | "title"
  > {
  price: string | null;
  photo: string | null;
}

export function createTvPromotion(id: string): TvPromotion {
  return {
    id,
    active: true,
    template: "new",
    itemId: null,
    title: "",
    subtitle: "",
    description: "",
    showMenuPrice: true,
    price: null,
    image: null,
    photoItemId: null,
    screens: [...TV_PROMOTION_SCREENS],
    seconds: TV_SLIDE_SECONDS.default,
    startsAt: null,
    endsAt: null,
  };
}

const ID = /^[A-Za-z0-9_-]{1,100}$/;
const CAFE_TIME = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/;

function idOrNull(value: unknown) {
  return typeof value === "string" && ID.test(value) ? value : null;
}

function text(value: unknown, limit: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

function cafeTimeOrNull(value: unknown) {
  return typeof value === "string" && CAFE_TIME.test(value) ? value : null;
}

function priceOrNull(value: unknown) {
  return typeof value === "number" && value >= 0 && value <= MAX_PRICE
    ? Math.round(value * 100) / 100
    : null;
}

export function normalizeTvPromotions(value: unknown): TvPromotion[] {
  if (!Array.isArray(value)) return [];
  const promotions: TvPromotion[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const input = entry as Record<string, unknown>;
    const id = idOrNull(input.id);
    if (!id || promotions.some((known) => known.id === id)) continue;
    const defaults = createTvPromotion(id);
    const screens = Array.isArray(input.screens) ? input.screens : [];
    promotions.push({
      id,
      active: input.active === true,
      template:
        TV_PROMOTION_TEMPLATES.find((template) => template === input.template) ??
        defaults.template,
      itemId: idOrNull(input.itemId),
      title: text(input.title, TV_PROMOTION_LIMITS.title),
      subtitle: text(input.subtitle, TV_PROMOTION_LIMITS.subtitle),
      description: text(input.description, TV_PROMOTION_LIMITS.description),
      showMenuPrice: input.showMenuPrice !== false,
      price: priceOrNull(input.price),
      image: normalizeTvImage(input.image),
      photoItemId: idOrNull(input.photoItemId),
      screens: TV_PROMOTION_SCREENS.filter((screen) => screens.includes(screen)),
      seconds:
        typeof input.seconds === "number" && Number.isFinite(input.seconds)
          ? Math.min(TV_SLIDE_SECONDS.max, Math.max(TV_SLIDE_SECONDS.min, input.seconds))
          : defaults.seconds,
      startsAt: cafeTimeOrNull(input.startsAt),
      endsAt: cafeTimeOrNull(input.endsAt),
    });
  }
  return promotions.slice(0, MAX_PROMOTIONS);
}

export interface TvPromotionSettings {
  /** TV 2 and TV 3 take turns, so one of them always shows the menu. */
  alternate: boolean;
  promotions: TvPromotion[];
}

export function normalizeTvPromotionSettings(value: unknown): TvPromotionSettings {
  const input = (value ?? {}) as Record<string, unknown>;
  return {
    alternate: input.alternate === true,
    promotions: normalizeTvPromotions(input.promotions),
  };
}

export function parseTvPromotionSettings(value: string | null | undefined): TvPromotionSettings {
  try {
    return normalizeTvPromotionSettings(value ? JSON.parse(value) : null);
  } catch {
    return normalizeTvPromotionSettings(null);
  }
}

/** Both TVs show the menu at least this long between turns, more than their clocks differ. */
const TURN_GAP_SECONDS = 6;
/** Both TVs have read a save by then, even after one failed request. */
export const TV_TURNS_DELAY_MS = 45_000;

/** Alternation only applies while both TVs mix the menu with promotions. */
export function canAlternate(configs: TvConfigs) {
  return TV_PROMOTION_SCREENS.every((screen) => configs[screen].displayMode === "both");
}

/**
 * When `screen` may show promotions, or null when it does not take turns. Each
 * TV works this out alone, so it may only depend on what was saved: not on
 * which promotions are due, or which images load.
 */
export function getTvTurns(
  screen: TvScreenId,
  { alternate, promotions }: TvPromotionSettings,
  configs: TvConfigs,
  startsAt: number,
): TvTurns | null {
  const position = TV_PROMOTION_SCREENS.findIndex((entry) => entry === screen);
  if (!alternate || position === -1 || !canAlternate(configs)) return null;
  const from = cafeTime(startsAt);
  const turnSeconds = Math.max(
    TV_SLIDE_SECONDS.min,
    ...promotions
      .filter(
        ({ active, screens, endsAt }) =>
          active && screens.length > 0 && (endsAt === null || endsAt > from),
      )
      .map(({ seconds }) => seconds),
  );
  const menuSeconds = Math.max(...TV_PROMOTION_SCREENS.map((id) => configs[id].menuSeconds));
  const cycleSeconds = Math.max(turnSeconds + menuSeconds, 2 * (turnSeconds + TURN_GAP_SECONDS));
  return {
    startsAt: startsAt + (position * cycleSeconds * 1000) / TV_PROMOTION_SCREENS.length,
    cycleSeconds,
    turnSeconds,
  };
}

const CAFE_CLOCK = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The time on the cafe's wall, in the form dates are stored, so text order is time order. */
export function cafeTime(ms: number) {
  const parts = Object.fromEntries(
    CAFE_CLOCK.formatToParts(ms).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function isPromotionDue(
  { startsAt, endsAt }: Pick<TvPromotion, "startsAt" | "endsAt">,
  now: string,
) {
  return (startsAt === null || startsAt <= now) && (endsAt === null || now < endsAt);
}

function menuPrice(product: QrMenuProduct) {
  const values = getQrMenuPriceOptions(product).map(({ value }) => value);
  const lowest = Math.min(...values);
  const from = values.some((value) => value !== lowest) ? "From " : "";
  return `${from}${formatQrMenuPrice(lowest)}`;
}

/** Null when it has no title, or its product is no longer on the menu. */
export function buildPromotionView(
  promotion: TvPromotion,
  products: QrMenuProduct[],
  photos: TvPhotos,
  animate = true,
): TvPromotionView | null {
  const { id, template, subtitle, seconds, startsAt, endsAt, itemId, image } = promotion;
  const product = products.find((entry) => entry.id === itemId);
  if (itemId && !product) return null;
  const title = promotion.title || product?.name || "";
  if (!title) return null;

  const uploaded = image && photos.media[image.publicId];
  const price = product
    ? promotion.showMenuPrice
      ? menuPrice(product)
      : null
    : promotion.price === null
      ? null
      : formatQrMenuPrice(promotion.price);
  return {
    id,
    template,
    title,
    subtitle,
    description: promotion.description || product?.description || "",
    price,
    photo: uploaded
      ? animate
        ? uploaded.src
        : uploaded.still
      : (photos.products[promotion.photoItemId ?? itemId ?? ""] ?? null),
    seconds,
    startsAt,
    endsAt,
  };
}

/** Everything one TV may show, now or later. The TV itself checks the times. */
export function getScreenPromotions(
  screen: TvScreenId,
  promotions: TvPromotion[],
  categories: QrMenuCategory[],
  photos: TvPhotos,
  animate: boolean,
): TvPromotionView[] {
  const products = categories.flatMap((category) => category.products);
  return promotions
    .filter(({ active, screens }) => active && screens.some((entry) => entry === screen))
    .flatMap((promotion) => buildPromotionView(promotion, products, photos, animate) ?? []);
}

/** Sizes in design pixels of the 1920x1080 stage. */
export const TV_PROMOTION_TEXT = {
  width: 830,
  kicker: 46,
  subtitle: 50,
  description: 38,
  price: 104,
  gap: 28,
} as const;

const TEXT_HEIGHT = 850;
const TITLE = { max: 168, min: 56, line: 1.02, em: 0.56 };

/** The largest title that leaves room for everything else and never splits a word. */
export function getPromotionTitleSize({
  title,
  subtitle,
  description,
  price,
}: Pick<TvPromotionView, "title" | "subtitle" | "description" | "price">) {
  const t = TV_PROMOTION_TEXT;
  const block = (value: string, size: number) =>
    value ? lineCount(value, size * 0.5, t.width) * size * 1.25 + t.gap : 0;
  const room =
    TEXT_HEIGHT -
    (t.kicker * 1.5 + t.gap) -
    block(subtitle, t.subtitle) -
    block(description, t.description) -
    (price ? t.price * 1.4 + t.gap : 0);
  const longestWord = Math.max(...title.split(" ").map((word) => word.length));
  let size: number = TITLE.max;
  while (
    size > TITLE.min &&
    (longestWord * size * TITLE.em > t.width ||
      lineCount(title, size * TITLE.em, t.width) * size * TITLE.line > room)
  ) {
    size -= 4;
  }
  return size;
}

/** One short line for the admin list. */
export function getPromotionStatus(
  promotion: TvPromotion,
  hasView: boolean,
  now: string,
): { live: boolean; text: string } {
  const { active, itemId, screens, startsAt, endsAt } = promotion;
  const off = (text: string) => ({ live: false, text });
  if (!hasView) return off(itemId ? "Product is not on the menu" : "Needs a title");
  if (screens.length === 0) return off("No TV chosen");
  if (startsAt && endsAt && endsAt <= startsAt) return off("Ends before it starts");
  if (!active) return off("Off");
  if (endsAt && endsAt <= now) return off("Ended");
  if (startsAt && startsAt > now) return off("Scheduled");
  return { live: true, text: "On" };
}
