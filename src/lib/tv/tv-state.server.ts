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
import { getTvPhotos } from "./tv-photos.server";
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
    const [menu, configs, photos] = await Promise.all([
      getQrMenuData(),
      loadTvConfigs(),
      getTvPhotos(),
    ]);
    return menu.status === "ready" ? { categories: menu.categories, configs, photos } : null;
  } catch {
    console.error("TV state unavailable: settings could not be read.");
    return null;
  }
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
    photos: Object.fromEntries(
      categories.flatMap(({ products }) =>
        products.flatMap(({ id }) => (state.photos[id] ? [[id, state.photos[id]]] : [])),
      ),
    ),
  };
}
