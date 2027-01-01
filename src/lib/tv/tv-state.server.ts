import "server-only";

import { unstable_cache } from "next/cache";

import { getQrMenuData } from "../qr-menu.server";
import { createLivePublicServerClient } from "../supabase-public";
import { getTvCanvaImages } from "./tv-canva";
import {
  TV_SCREEN_IDS,
  parseTvConfig,
  tvConfigKey,
  type TvConfigs,
  type TvScreenId,
} from "./tv-config";
import type { TvCanvaUrls } from "./tv-media";
import { TV_PROMOTION_IMAGE_WIDTH } from "./tv-media-core";
import {
  getTvBackdrops,
  getTvCanvaPictures,
  getTvCanvaVideos,
  getTvMediaUrls,
  getTvPhotos,
} from "./tv-photos.server";
import {
  TV_PROMOTIONS_KEY,
  TV_TURNS_DELAY_MS,
  getScreenPromotions,
  getTvTurns,
  parseTvPromotionSettings,
  type TvPromotionSettings,
} from "./tv-promotions";
import type { TvState } from "./tv-sync";

/** Clearing this tag sends the current menu and settings to the TVs. */
export const TV_STATE_TAG = "tv-state";

async function loadTvSettings(): Promise<
  TvPromotionSettings & { configs: TvConfigs; savedAt: number }
> {
  const supabase = createLivePublicServerClient();
  if (!supabase) throw new Error("Supabase public environment is not configured.");

  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value, updated_at")
    .in("key", [...TV_SCREEN_IDS.map(tvConfigKey), TV_PROMOTIONS_KEY]);

  // A failed read must not look like "no settings saved" and reset the screen.
  if (error) throw error;
  const savedAt = Date.parse(data.find((row) => row.key === TV_PROMOTIONS_KEY)?.updated_at ?? "");
  const valueOf = (key: string) => data.find((row) => row.key === key)?.value;
  return {
    configs: Object.fromEntries(
      TV_SCREEN_IDS.map((screen) => [
        screen,
        parseTvConfig(valueOf(tvConfigKey(screen)), screen),
      ]),
    ) as TvConfigs,
    ...parseTvPromotionSettings(valueOf(TV_PROMOTIONS_KEY)),
    savedAt: Number.isFinite(savedAt) ? savedAt : 0,
  };
}

/** Everything the admin needs; null when the menu or settings cannot be verified. */
export async function getTvAdminState() {
  try {
    const [menu, { configs, alternate, promotions, savedAt }, products] = await Promise.all([
      getQrMenuData(),
      loadTvSettings(),
      getTvPhotos(),
    ]);
    if (menu.status !== "ready") return null;
    return {
      categories: menu.categories,
      configs,
      alternate,
      promotions,
      savedAt,
      photos: {
        products: products.small,
        cutouts: products.cutouts,
        backdrops: getTvBackdrops(TV_SCREEN_IDS.flatMap((screen) => configs[screen].backdrop ?? [])),
        canva: Object.assign(
          {},
          ...TV_SCREEN_IDS.map((screen) =>
            getTvCanvaPictures(
              [configs[screen].canvaImage ?? [], configs[screen].canvaImage2 ?? []].flat(),
              screen === "1",
            ),
          ),
        ) as Record<string, TvCanvaUrls>,
        canvaVideos: getTvCanvaVideos(
          TV_SCREEN_IDS.flatMap((screen) => configs[screen].canvaVideo ?? []),
        ),
        media: getTvMediaUrls(TV_SCREEN_IDS.flatMap((screen) => configs[screen].media)),
      },
      promotionPhotos: {
        products: products.large,
        media: getTvMediaUrls(
          promotions.flatMap(({ image }) => image ?? []),
          TV_PROMOTION_IMAGE_WIDTH,
        ),
      },
    };
  } catch {
    console.error("TV state unavailable: settings could not be read.");
    return null;
  }
}

/**
 * The menu all TVs show. It is read from the database once and kept until an
 * admin sends the menu or saves the TV settings, so polling never reaches the
 * database. Throws, so a failure is never kept.
 */
const readPushedTvState = unstable_cache(
  async () => {
    const state = await getTvAdminState();
    if (!state) throw new Error("TV state unavailable.");
    return state;
  },
  // Per deployment, as new code may expect another shape.
  ["tv-state", process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? ""],
  { revalidate: false, tags: [TV_STATE_TAG] },
);

function only<T>(record: Record<string, T>, keys: string[]): Record<string, T> {
  return Object.fromEntries(keys.flatMap((key) => (record[key] ? [[key, record[key]]] : [])));
}

export async function getTvState(screen: TvScreenId): Promise<TvState | null> {
  const state = await readPushedTvState().catch(() => null);
  if (!state) return null;

  const config = state.configs[screen];
  const categories = state.categories.filter(({ slug }) => config.categorySlugs.includes(slug));
  const productIds = categories.flatMap(({ products }) => products.map(({ id }) => id));
  return {
    status: "ready",
    version: process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? "",
    config,
    categories,
    promotions:
      config.displayMode === "menu"
        ? []
        : getScreenPromotions(
            screen,
            state.promotions,
            state.categories,
            state.promotionPhotos,
            config.animate,
          ),
    turns: getTvTurns(screen, state, state.configs, state.savedAt + TV_TURNS_DELAY_MS),
    photos: {
      products: only(state.photos.products, productIds),
      cutouts: only(state.photos.cutouts, productIds),
      backdrops: only(state.photos.backdrops, config.backdrop ? [config.backdrop.publicId] : []),
      canva: only(
        state.photos.canva,
        getTvCanvaImages(config).map(({ publicId }) => publicId),
      ),
      canvaVideos: only(
        state.photos.canvaVideos,
        config.boardMode === "canva" && config.canvaVideo ? [config.canvaVideo.publicId] : [],
      ),
      media: only(
        state.photos.media,
        config.media.map(({ publicId }) => publicId),
      ),
    },
  };
}
