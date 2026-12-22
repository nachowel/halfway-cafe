import "server-only";

import mapping from "../../data/cloudinary-assets.v1.json";
import { resolvePublicImage } from "../public-images.server";
import { createLivePublicServerClient } from "../supabase-public";
import { TV_SCREEN_IDS, type TvConfigs } from "./tv-config";
import { getTvMediaUrl, type CloudinaryKeys } from "./tv-media-core";
import type { TvPhotos } from "./tv-media";

const PATH_BY_REFERENCE = new Map(
  mapping.assets.map((asset) => [`cloudinary/${asset.publicId}`, asset.objectPath]),
);

/**
 * Set Breakfast 5 is saved with the photo of Set Breakfast 1. Its own photo is
 * in the same storage folder. This stops applying once the menu is corrected.
 */
const SET_5_ID = "5e2c2308-5fdb-44b0-81c3-e36e0455b7ef";
const SET_1_PHOTO = "/set%20breakfast/set1.png";
const SET_5_PHOTO = "/set%20breakfast/set5.png";

function correctSource(id: string, source: string | null) {
  return id === SET_5_ID && source?.includes(SET_1_PHOTO)
    ? source.replace(SET_1_PHOTO, SET_5_PHOTO)
    : source;
}

/** Null when uploads are not configured on this server. */
export function getCloudinaryKeys(): CloudinaryKeys | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

/** Signed URLs for every uploaded image the TVs refer to. */
export function getTvMediaUrls(configs: TvConfigs): TvPhotos["media"] {
  const keys = getCloudinaryKeys();
  if (!keys) return {};
  return Object.fromEntries(
    TV_SCREEN_IDS.flatMap((screen) => configs[screen].media).map((entry) => [
      entry.publicId,
      getTvMediaUrl(entry, keys),
    ]),
  );
}

/**
 * Photo per product id, from the image saved on the product. Stock photos and
 * images outside the approved set are left out. Photos are decoration, so a
 * failure here must never take the menu down.
 */
export async function getTvPhotos(): Promise<Record<string, string>> {
  const supabase = createLivePublicServerClient();
  const { data } =
    (await supabase?.from("menu_items").select("id, image_url").eq("active", true)) ?? {};

  const photos: Record<string, string> = {};
  for (const { id, image_url } of data ?? []) {
    const source = correctSource(id, image_url);
    const image = resolvePublicImage(PATH_BY_REFERENCE.get(source ?? "") ?? source, "thumbnail");
    // "supabase" is the public copy of the same photo, used without Cloudinary keys.
    if (image?.provider === "cloudinary" || image?.provider === "supabase") {
      photos[id] = image.src;
    }
  }
  return photos;
}
