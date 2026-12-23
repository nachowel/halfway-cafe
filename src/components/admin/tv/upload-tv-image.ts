import { confirmTvUpload, requestTvUpload } from "@/app/admin/tv-menu/actions";
import { TV_CANVA_SIZE, isTvCanvaSize } from "@/lib/tv/tv-canva";
import {
  TV_MEDIA_MAX_BYTES,
  hasTransparency,
  inspectTvImage,
  type TvCanvaUrls,
  type TvImage,
  type TvMediaUrl,
} from "@/lib/tv/tv-media";

/** Message is safe to show to the admin. */
class TvUploadError extends Error {}

export function uploadErrorText(reason: unknown) {
  return reason instanceof TvUploadError
    ? reason.message
    : "The image could not be uploaded. Check your connection and that you are still signed in.";
}

/** Sends one file from the browser to Cloudinary. Nothing is published by this. */
export async function uploadTvImage(
  file: File,
): Promise<{
  image: TvImage;
  url: TvMediaUrl;
  large: TvMediaUrl;
  /** Large still version, for the background. */
  backdrop: string;
  canva: TvCanvaUrls;
  transparent: boolean;
}> {
  if (file.size > TV_MEDIA_MAX_BYTES) {
    throw new TvUploadError("This file is over 10 MB. Please choose a smaller one.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = inspectTvImage(bytes);
  if (!image) throw new TvUploadError("Please choose a GIF, WebP, JPG or PNG image.");

  const request = await requestTvUpload();
  if (!request.ok) throw new TvUploadError(request.error);

  const form = new FormData();
  for (const [name, value] of Object.entries(request.ticket.fields)) form.append(name, value);
  form.append("file", file);
  const response = await fetch(request.ticket.url, { method: "POST", body: form });
  const stored = await response.json().catch(() => null);
  if (!response.ok || !stored) {
    const reason = stored?.error?.message;
    throw new TvUploadError(
      typeof reason === "string"
        ? `Cloudinary did not accept this image: ${reason}`
        : "The image could not be uploaded. Please try again.",
    );
  }

  const { public_id: publicId, version, signature } = stored;
  const checked = await confirmTvUpload({ publicId, version, signature, format: image.format });
  if (!checked.ok) throw new TvUploadError(checked.error);
  return {
    image: { publicId, version, ...image, label: file.name },
    url: checked.url,
    large: checked.large,
    backdrop: checked.backdrop,
    canva: checked.canva,
    transparent: hasTransparency(bytes),
  };
}

/** A finished menu for TV 1. Its size is checked before anything is sent. */
export async function uploadTvCanva(file: File) {
  const found = inspectTvImage(new Uint8Array(await file.arrayBuffer()));
  if (!found || found.format === "gif" || found.animated) {
    throw new TvUploadError("Please choose a still JPG, PNG or WebP picture.");
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new TvUploadError("This picture could not be opened. Please save it again.");
  const { width, height } = bitmap;
  bitmap.close();
  if (!isTvCanvaSize({ width, height })) {
    throw new TvUploadError(
      `This picture is ${width} x ${height} pixels. It must be exactly ${TV_CANVA_SIZE.width} x ${TV_CANVA_SIZE.height}, or the plates would turn in the wrong place.`,
    );
  }
  return uploadTvImage(file);
}
