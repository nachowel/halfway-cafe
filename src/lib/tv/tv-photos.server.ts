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
  for (const { id, image_url: source } of data ?? []) {
    const image = resolvePublicImage(PATH_BY_REFERENCE.get(source) ?? source, "thumbnail");
    // "supabase" is the public copy of the same photo, used without Cloudinary keys.
    if (image?.provider === "cloudinary" || image?.provider === "supabase") {
      photos[id] = image.src;
    }
  }
  return photos;
}
