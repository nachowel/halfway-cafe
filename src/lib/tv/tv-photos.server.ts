import "server-only";

import mapping from "../../data/cloudinary-assets.v1.json";
import { resolvePublicImage } from "../public-images.server";
import { createLivePublicServerClient } from "../supabase-public";

const PATH_BY_REFERENCE = new Map(
  mapping.assets.map((asset) => [`cloudinary/${asset.publicId}`, asset.objectPath]),
);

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
