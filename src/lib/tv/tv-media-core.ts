import { createHash } from "node:crypto";

import { hasHalfwayAdminClaim, type AuthClaimSubject } from "../admin-auth-core.ts";
import { signCloudinaryDeliveryPath } from "../public-image-core.ts";
import {
  TV_MEDIA_FORMATS,
  isTvMediaFormat,
  isTvMediaPublicId,
  type TvMedia,
  type TvMediaUrl,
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
  | { ok: true; url: TvMediaUrl; large: TvMediaUrl }
  | { ok: false; error: string };

type StoredImage = Pick<TvMedia, "publicId" | "version" | "format">;

/** The largest photo area is 295 design pixels wide, so 590 on a 4K TV. */
const BOARD_WIDTH = 640;
/** A promotion photo fills about half the screen, or all of it. */
export const TV_PROMOTION_IMAGE_WIDTH = 1280;

function signParameters(parameters: Record<string, string>, apiSecret: string) {
  const serialized = Object.keys(parameters)
    .sort()
    .map((key) => `${key}=${parameters[key]}`)
    .join("&");
  return createHash("sha1").update(`${serialized}${apiSecret}`).digest("hex");
}

export function getTvMediaUrl(
  { publicId, version, format }: StoredImage,
  { cloudName, apiSecret }: Pick<CloudinaryKeys, "cloudName" | "apiSecret">,
  maxWidth = BOARD_WIDTH,
): TvMediaUrl {
  const deliver = (transformation: string) => {
    const path = `${transformation}/v${version}/${publicId}.${format}`;
    const signature = signCloudinaryDeliveryPath(path, apiSecret);
    return `https://res.cloudinary.com/${cloudName}/image/upload/s--${signature}--/${path}`;
  };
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
  now = () => new Date(),
}: {
  getUser: () => Promise<AuthClaimSubject | null>;
  keys: CloudinaryKeys | null;
  uuid: () => string;
  now?: () => Date;
}): Promise<TvUploadTicketResult> {
  const refusal = await refuse(getUser);
  if (refusal) return { ok: false, error: refusal };
  if (!keys) return { ok: false, error: NOT_CONFIGURED };

  const signed = {
    allowed_formats: TV_MEDIA_FORMATS.join(","),
    overwrite: "false",
    public_id: `halfway-cafe/tv/${uuid()}`,
    timestamp: String(Math.floor(now().getTime() / 1000)),
  };
  return {
    ok: true,
    ticket: {
      url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(keys.cloudName)}/image/upload`,
      fields: {
        ...signed,
        api_key: keys.apiKey,
        signature: signParameters(signed, keys.apiSecret),
      },
    },
  };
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
    !isTvMediaPublicId(publicId) ||
    !Number.isSafeInteger(version) ||
    !isTvMediaFormat(format) ||
    signature !==
      signParameters({ public_id: publicId, version: String(version) }, keys.apiSecret)
  ) {
    return { ok: false, error: "The upload could not be verified. Please try again." };
  }
  const image = { publicId, version: version as number, format };
  return {
    ok: true,
    url: getTvMediaUrl(image, keys),
    large: getTvMediaUrl(image, keys, TV_PROMOTION_IMAGE_WIDTH),
  };
}
