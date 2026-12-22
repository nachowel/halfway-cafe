import "server-only";

import { getQrMenuData } from "../qr-menu.server";
import { createLivePublicServerClient } from "../supabase-public";
import {
  TV_SCREEN_IDS,
  parseTvConfig,
  tvConfigKey,
  type TvConfigs,
  type TvScreenId,
} from "./tv-config";
import { getTvMediaUrls, getTvPhotos } from "./tv-photos.server";
import type { TvState } from "./tv-sync";

async function loadTvConfigs(): Promise<TvConfigs> {
  const supabase = createLivePublicServerClient();
  if (!supabase) throw new Error("Supabase public environment is not configured.");

  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", TV_SCREEN_IDS.map(tvConfigKey));

  // A failed read must not look like "no settings saved" and reset the screen.
  if (error) throw error;
  return Object.fromEntries(
    TV_SCREEN_IDS.map((screen) => [
      screen,
      parseTvConfig(data.find((row) => row.key === tvConfigKey(screen))?.value, screen),
    ]),
  ) as TvConfigs;
}

/** Everything the admin needs; null when the menu or settings cannot be verified. */
export async function getTvAdminState() {
  try {
    const [menu, configs, products] = await Promise.all([
      getQrMenuData(),
      loadTvConfigs(),
      getTvPhotos(),
    ]);
    if (menu.status !== "ready") return null;
    const photos = { products, media: getTvMediaUrls(configs) };
    return { categories: menu.categories, configs, photos };
  } catch {
    console.error("TV state unavailable: settings could not be read.");
    return null;
  }
}

function only<T>(record: Record<string, T>, keys: string[]): Record<string, T> {
  return Object.fromEntries(keys.flatMap((key) => (record[key] ? [[key, record[key]]] : [])));
}

export async function getTvState(screen: TvScreenId): Promise<TvState | null> {
  const state = await getTvAdminState();
  if (!state) return null;

  const config = state.configs[screen];
  const categories = state.categories.filter(({ slug }) => config.categorySlugs.includes(slug));
  return {
    status: "ready",
    version: process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? "",
    config,
    categories,
    photos: {
      products: only(
        state.photos.products,
        categories.flatMap(({ products }) => products.map(({ id }) => id)),
      ),
      media: only(
        state.photos.media,
        config.media.map(({ publicId }) => publicId),
      ),
    },
  };
}
