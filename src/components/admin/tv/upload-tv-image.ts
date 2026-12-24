import { confirmTvUpload, confirmTvVideoUpload, requestTvUpload } from "@/app/admin/tv-menu/actions";
import { TV_CANVA_SIZE, isTvCanvaSize } from "@/lib/tv/tv-canva";
import {
  TV_MEDIA_MAX_BYTES,
  TV_VIDEO_MAX_BYTES,
  hasTransparency,
  inspectTvImage,
  isMp4,
  type TvCanvaUrls,
  type TvImage,
  type TvMediaUrl,
  type TvVideo,
} from "@/lib/tv/tv-media";

/** Message is safe to show to the admin. */
class TvUploadError extends Error {}

export function uploadErrorText(reason: unknown) {
  return reason instanceof TvUploadError
    ? reason.message
    : "The file could not be uploaded. Check your connection and that you are still signed in.";
}

/** Sends the file straight to Cloudinary and returns its signed answer. */
async function sendToCloudinary(file: File, kind: "image" | "video") {
  const request = await requestTvUpload(kind);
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
        ? `Cloudinary did not accept this ${kind}: ${reason}`
        : `The ${kind} could not be uploaded. Please try again.`,
    );
  }
  const { public_id: publicId, version, signature } = stored;
  return { publicId, version, signature };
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

  const { publicId, version, signature } = await sendToCloudinary(file, "image");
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

/** A finished menu picture. Its size is checked before anything is sent. */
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
      `This picture is ${width} x ${height} pixels. It must be exactly ${TV_CANVA_SIZE.width} x ${TV_CANVA_SIZE.height}.`,
    );
  }
  return uploadTvImage(file);
}

/** Width divided by height of a video, or null when the browser cannot play it. */
function readVideoShape(file: File) {
  return new Promise<number | null>((resolve) => {
    const video = document.createElement("video");
    const src = URL.createObjectURL(file);
    const finish = (shape: number | null) => {
      URL.revokeObjectURL(src);
      resolve(shape);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () =>
      finish(video.videoHeight > 0 ? video.videoWidth / video.videoHeight : null);
    video.onerror = () => finish(null);
    video.src = src;
  });
}

/** A finished menu as a video, with the same shape as the picture below it. */
export async function uploadTvCanvaVideo(file: File): Promise<{ video: TvVideo; url: string }> {
  if (file.size > TV_VIDEO_MAX_BYTES) {
    throw new TvUploadError("This video is over 60 MB. Please download a shorter or 1080p one.");
  }
  if (!isMp4(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) {
    throw new TvUploadError("Please choose an MP4 video.");
  }
  const shape = await readVideoShape(file);
  if (shape === null) throw new TvUploadError("This video could not be opened. Please save it again.");
  if (Math.abs(shape / (TV_CANVA_SIZE.width / TV_CANVA_SIZE.height) - 1) > 0.02) {
    throw new TvUploadError("This video has another shape than the menu picture.");
  }

  const answer = await sendToCloudinary(file, "video");
  const checked = await confirmTvVideoUpload(answer);
  if (!checked.ok) throw new TvUploadError(checked.error);
  const { publicId, version } = answer;
  return { video: { publicId, version, label: file.name }, url: checked.url };
}
