import "server-only";

import mapping from "../../data/cloudinary-assets.v1.json";
import { resolvePublicImage } from "../public-images.server";
import { createLivePublicServerClient } from "../supabase-public";
import { getTvMediaUrl, type CloudinaryKeys } from "./tv-media-core";
import type { TvImage, TvPhotos } from "./tv-media";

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

/** Signed URLs for uploaded images, by public ID. */
export function getTvMediaUrls(images: TvImage[], maxWidth?: number): TvPhotos["media"] {
  const keys = getCloudinaryKeys();
  if (!keys) return {};
  return Object.fromEntries(
    images.map((image) => [image.publicId, getTvMediaUrl(image, keys, maxWidth)]),
  );
}

/**
 * Photo per product id, small for the menu and large for promotions, from the
 * image saved on the product. Stock photos and
 * images outside the approved set are left out. Photos are decoration, so a
 * failure here must never take the menu down.
 */
export async function getTvPhotos(): Promise<
  Record<"small" | "large", Record<string, string>>
> {
  const supabase = createLivePublicServerClient();
  const { data } =
    (await supabase?.from("menu_items").select("id, image_url").eq("active", true)) ?? {};

  const small: Record<string, string> = {};
  const large: Record<string, string> = {};
  for (const { id, image_url: source } of data ?? []) {
    const path = PATH_BY_REFERENCE.get(source) ?? source;
    const image = resolvePublicImage(path, "thumbnail");
    // "supabase" is the public copy of the same photo, used without Cloudinary keys.
    if (image?.provider === "cloudinary" || image?.provider === "supabase") {
      small[id] = image.src;
      large[id] = resolvePublicImage(path, "content")?.src ?? image.src;
    }
  }
  return { small, large };
}
