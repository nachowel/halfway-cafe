import "server-only";

import { getQrMenuData } from "../qr-menu.server";
import { createLivePublicServerClient } from "../supabase-public";
import { parseTvConfig, TV_CONFIG_KEY, type TvConfig } from "./tv-config";
import { getTvPhotos } from "./tv-photos.server";
import type { TvState } from "./tv-sync";

async function loadTvConfig(): Promise<TvConfig> {
  const supabase = createLivePublicServerClient();
  if (!supabase) throw new Error("Supabase public environment is not configured.");

  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", TV_CONFIG_KEY)
    .maybeSingle();

  // A failed read must not look like "no settings saved" and reset the screen.
  if (error) throw error;
  return parseTvConfig(data?.value);
}

/** Returns null when the menu or settings cannot be verified. */
export async function getTvState(): Promise<TvState | null> {
  try {
    const [menu, config] = await Promise.all([getQrMenuData(), loadTvConfig()]);
    if (menu.status !== "ready") return null;

    return {
      status: "ready",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? "",
      config,
      categories: menu.categories,
      photos: getTvPhotos(),
    };
  } catch {
    console.error("TV state unavailable: settings could not be read.");
    return null;
  }
}
