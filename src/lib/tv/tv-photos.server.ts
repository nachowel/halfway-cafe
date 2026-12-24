import "server-only";

import mapping from "../../data/cloudinary-assets.v1.json";
import cutoutMap from "../../data/tv-cutouts.v1.json";
import { resolvePublicImage } from "../public-images.server";
import { createLivePublicServerClient } from "../supabase-public";
import {
  TV_BACKDROP_WIDTH,
  getTvCanvaUrls,
  getTvMediaUrl,
  getTvVideoUrl,
  type CloudinaryKeys,
} from "./tv-media-core";
import type { TvCanvaUrls, TvImage, TvPhoto, TvPhotos, TvVideo } from "./tv-media";

const PATH_BY_REFERENCE = new Map(
  mapping.assets.map((asset) => [`cloudinary/${asset.publicId}`, asset.objectPath]),
);

/**
 * Photos without their background, made for the TVs, by the public ID of the
 * website photo they replace. `large` is the version for promotions.
 */
const CUTOUTS = cutoutMap.assets as Record<string, TvPhoto & { large?: string }>;
const PUBLIC_ID_BY_PATH = new Map(mapping.assets.map((asset) => [asset.objectPath, asset.publicId]));
/** Set 5 is saved with the photo of Set 1. No photo is better than a wrong one. */
const SET_5 = {
  name: "Set Breakfast 5",
  wrongPhoto: "halfway-cafe/set-breakfast/set1--9624d1731928",
};

function getPublicId(path: string) {
  const objectPath = path.match(/\/storage\/v1\/object\/\w+\/([^?]+)/)?.[1] ?? path;
  try {
    return PUBLIC_ID_BY_PATH.get(decodeURIComponent(objectPath).replace(/^\/+/, ""));
  } catch {
    return undefined;
  }
}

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

/** Background images fill the screen and are always still. */
export function getTvBackdrops(images: TvImage[]): Record<string, string> {
  return Object.fromEntries(
    Object.entries(getTvMediaUrls(images, TV_BACKDROP_WIDTH)).map(([id, url]) => [id, url.still]),
  );
}

/** Finished menu pictures, with the plates that turn on TV 1, by public ID. */
export function getTvCanvaPictures(
  images: TvImage[],
  hasPlates: boolean,
): Record<string, TvCanvaUrls> {
  const keys = getCloudinaryKeys();
  if (!keys) return {};
  return Object.fromEntries(
    images.map((image) => [image.publicId, getTvCanvaUrls(image, keys, hasPlates)]),
  );
}

/** Finished menu videos, by public ID. */
export function getTvCanvaVideos(videos: TvVideo[]): Record<string, string> {
  const keys = getCloudinaryKeys();
  if (!keys) return {};
  return Object.fromEntries(videos.map((video) => [video.publicId, getTvVideoUrl(video, keys)]));
}

/**
 * Photo per product id, small for the menu and large for promotions, from the
 * image saved on the product. Stock photos and
 * images outside the approved set are left out. Photos are decoration, so a
 * failure here must never take the menu down.
 */
export async function getTvPhotos(): Promise<
  Record<"small" | "large", Record<string, string>> & { cutouts: Record<string, TvPhoto> }
> {
  const supabase = createLivePublicServerClient();
  const { data } =
    (await supabase?.from("menu_items").select("id, name, image_url").eq("active", true)) ?? {};

  const small: Record<string, string> = {};
  const large: Record<string, string> = {};
  const cutouts: Record<string, TvPhoto> = {};
  for (const { id, name, image_url: source } of data ?? []) {
    const path = PATH_BY_REFERENCE.get(source) ?? source;
    const publicId = source ? getPublicId(path) : undefined;
    if (name === SET_5.name && publicId === SET_5.wrongPhoto) continue;
    const image = resolvePublicImage(path, "thumbnail");
    // "supabase" is the public copy of the same photo, used without Cloudinary keys.
    if (image?.provider === "cloudinary" || image?.provider === "supabase") {
      small[id] = image.src;
      const cutout = publicId ? CUTOUTS[publicId] : undefined;
      large[id] = cutout?.large ?? resolvePublicImage(path, "content")?.src ?? image.src;
      if (cutout) cutouts[id] = { src: cutout.src, shape: cutout.shape, own: cutout.own };
    }
  }
  return { small, large, cutouts };
}
