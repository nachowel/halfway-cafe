import { confirmTvUpload, requestTvUpload } from "@/app/admin/tv-menu/actions";
import {
  TV_MEDIA_MAX_BYTES,
  inspectTvImage,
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
): Promise<{ image: TvImage; url: TvMediaUrl; large: TvMediaUrl }> {
  if (file.size > TV_MEDIA_MAX_BYTES) {
    throw new TvUploadError("This file is over 10 MB. Please choose a smaller one.");
  }
  const image = inspectTvImage(new Uint8Array(await file.arrayBuffer()));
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
  };
}
