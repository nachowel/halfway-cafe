import { createHash } from "node:crypto";

import { hasHalfwayAdminClaim, type AuthClaimSubject } from "../admin-auth-core.ts";
import { signCloudinaryDeliveryPath } from "../public-image-core.ts";
import { TV_CANVA_PLATES, TV_CANVA_PLATE_SIZE, TV_CANVA_SIZE } from "./tv-canva.ts";
import {
  TV_MEDIA_FORMATS,
  isTvMediaFormat,
  isTvMediaPublicId,
  type TvCanvaUrls,
  type TvMedia,
  type TvMediaUrl,
  type TvVideo,
} from "./tv-media.ts";

export interface CloudinaryKeys {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface TvUploadTicket {
  url: string;
  fields: Record<string, string>;
}

export type TvUploadTicketResult =
  | { ok: true; ticket: TvUploadTicket }
  | { ok: false; error: string };

export type TvUploadCheckResult =
  /** `large` is for a full-screen promotion. */
  | { ok: true; url: TvMediaUrl; large: TvMediaUrl; backdrop: string; canva: TvCanvaUrls }
  | { ok: false; error: string };

export type TvVideoCheckResult = { ok: true; url: string } | { ok: false; error: string };

type StoredImage = Pick<TvMedia, "publicId" | "version" | "format">;

/** The largest photo area is 295 design pixels wide, so 590 on a 4K TV. */
const BOARD_WIDTH = 640;
/** A promotion photo fills about half the screen, or all of it. */
export const TV_PROMOTION_IMAGE_WIDTH = 1280;
export const TV_BACKDROP_WIDTH = 1920;

function signParameters(parameters: Record<string, string>, apiSecret: string) {
  const serialized = Object.keys(parameters)
    .sort()
    .map((key) => `${key}=${parameters[key]}`)
    .join("&");
  return createHash("sha1").update(`${serialized}${apiSecret}`).digest("hex");
}

type DeliveryKeys = Pick<CloudinaryKeys, "cloudName" | "apiSecret">;

function deliverWith(
  { publicId, version, format }: StoredImage,
  { cloudName, apiSecret }: DeliveryKeys,
) {
  return (transformation: string) => {
    const path = `${transformation}/v${version}/${publicId}.${format}`;
    const signature = signCloudinaryDeliveryPath(path, apiSecret);
    return `https://res.cloudinary.com/${cloudName}/image/upload/s--${signature}--/${path}`;
  };
}

/**
 * The whole picture at its own 3840 pixels, and each plate as a small file, so
 * the TV never draws the large picture more than once. 4:4:4 keeps the edges of
 * coloured text sharp. Only the picture of TV 1 has plates.
 */
export function getTvCanvaUrls(
  image: StoredImage,
  keys: DeliveryKeys,
  hasPlates = true,
): TvCanvaUrls {
  const deliver = deliverWith(image, keys);
  const quality = "q_90:444/f_jpg";
  const side = TV_CANVA_PLATE_SIZE;
  return {
    image: deliver(`c_limit,w_${TV_CANVA_SIZE.width}/${quality}`),
    plates: (hasPlates ? TV_CANVA_PLATES : []).map(({ left, top }) =>
      deliver(`c_crop,g_north_west,h_${side},w_${side},x_${left},y_${top}/${quality}`),
    ),
  };
}

/** The file as it was uploaded, so Cloudinary has nothing to convert first. */
export function getTvVideoUrl(
  { publicId, version }: Pick<TvVideo, "publicId" | "version">,
  { cloudName, apiSecret }: DeliveryKeys,
) {
  const path = `v${version}/${publicId}.mp4`;
  const signature = signCloudinaryDeliveryPath(path, apiSecret);
  return `https://res.cloudinary.com/${cloudName}/video/upload/s--${signature}--/${path}`;
}

export function getTvMediaUrl(
  image: StoredImage,
  keys: DeliveryKeys,
  maxWidth = BOARD_WIDTH,
): TvMediaUrl {
  const deliver = deliverWith(image, keys);
  const size = `c_limit,w_${maxWidth}/q_auto`;
  return {
    src: deliver(`${size}/f_webp,fl_awebp`),
    still: deliver(`pg_1/${size}/f_webp`),
  };
}

async function refuse(getUser: () => Promise<AuthClaimSubject | null>) {
  const user = await getUser();
  if (!user) return "Your session has expired. Please sign in again.";
  return hasHalfwayAdminClaim(user) ? null : "You do not have permission to change TV images.";
}

const NOT_CONFIGURED = "Image uploads are not set up on this server.";

/**
 * Permission to upload one new file straight from the browser to Cloudinary.
 * It names the file and formats, never overwrites, and expires after an hour.
 */
export async function createTvUploadTicket({
  getUser,
  keys,
  uuid,
  kind = "image",
  now = () => new Date(),
}: {
  getUser: () => Promise<AuthClaimSubject | null>;
  keys: CloudinaryKeys | null;
  uuid: () => string;
  kind?: "image" | "video";
  now?: () => Date;
}): Promise<TvUploadTicketResult> {
  const refusal = await refuse(getUser);
  if (refusal) return { ok: false, error: refusal };
  if (!keys) return { ok: false, error: NOT_CONFIGURED };

  const signed = {
    allowed_formats: kind === "video" ? "mp4" : TV_MEDIA_FORMATS.join(","),
    overwrite: "false",
    public_id: `halfway-cafe/tv/${uuid()}`,
    timestamp: String(Math.floor(now().getTime() / 1000)),
  };
  return {
    ok: true,
    ticket: {
      url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(keys.cloudName)}/${kind}/upload`,
      fields: {
        ...signed,
        api_key: keys.apiKey,
        signature: signParameters(signed, keys.apiSecret),
      },
    },
  };
}

const NOT_VERIFIED = "The upload could not be verified. Please try again.";

/** Whether Cloudinary itself signed this answer to an upload. */
function isStored(publicId: unknown, version: unknown, signature: unknown, apiSecret: string) {
  return (
    isTvMediaPublicId(publicId) &&
    Number.isSafeInteger(version) &&
    signature === signParameters({ public_id: publicId, version: String(version) }, apiSecret)
  );
}

export async function checkTvVideoUpload({
  input,
  getUser,
  keys,
}: {
  input: unknown;
  getUser: () => Promise<AuthClaimSubject | null>;
  keys: CloudinaryKeys | null;
}): Promise<TvVideoCheckResult> {
  const refusal = await refuse(getUser);
  if (refusal) return { ok: false, error: refusal };
  if (!keys) return { ok: false, error: NOT_CONFIGURED };

  const { publicId, version, signature } = (input ?? {}) as Record<string, unknown>;
  if (!isStored(publicId, version, signature, keys.apiSecret)) {
    return { ok: false, error: NOT_VERIFIED };
  }
  const video = { publicId: publicId as string, version: version as number };
  return { ok: true, url: getTvVideoUrl(video, keys) };
}

/** Checks that Cloudinary really stored the file before the admin can use it. */
export async function checkTvUpload({
  input,
  getUser,
  keys,
}: {
  input: unknown;
  getUser: () => Promise<AuthClaimSubject | null>;
  keys: CloudinaryKeys | null;
}): Promise<TvUploadCheckResult> {
  const refusal = await refuse(getUser);
  if (refusal) return { ok: false, error: refusal };
  if (!keys) return { ok: false, error: NOT_CONFIGURED };

  const { publicId, version, format, signature } = (input ?? {}) as Record<string, unknown>;
  if (
    !isTvMediaFormat(format) ||
    !isStored(publicId, version, signature, keys.apiSecret)
  ) {
    return { ok: false, error: NOT_VERIFIED };
  }
  const image = { publicId: publicId as string, version: version as number, format };
  return {
    ok: true,
    url: getTvMediaUrl(image, keys),
    large: getTvMediaUrl(image, keys, TV_PROMOTION_IMAGE_WIDTH),
    backdrop: getTvMediaUrl(image, keys, TV_BACKDROP_WIDTH).still,
    canva: getTvCanvaUrls(image, keys),
  };
}
