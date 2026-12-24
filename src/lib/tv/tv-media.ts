/**
 * Images uploaded for the TVs. Only this reference is saved; the server turns
 * it into signed delivery URLs. Safe to import in the browser.
 */
export const TV_MEDIA_FORMATS = ["gif", "webp", "jpg", "png"] as const;
export type TvMediaFormat = (typeof TV_MEDIA_FORMATS)[number];

export const TV_MEDIA_MAX_BYTES = 10 * 1024 * 1024;
export const TV_VIDEO_MAX_BYTES = 60 * 1024 * 1024;
/** Room for one image per product, and a few per category. */
const MAX_MEDIA = 150;
const PUBLIC_ID = /^halfway-cafe\/tv\/[a-z0-9][a-z0-9-]{0,120}$/;
const TARGET = /^(category|item):[A-Za-z0-9_-]{1,100}$/;

export interface TvImage {
  publicId: string;
  version: number;
  format: TvMediaFormat;
  animated: boolean;
  /** File name, shown in the admin only. */
  label: string;
}

/** An uploaded MP4 of a finished menu. */
export type TvVideo = Pick<TvImage, "publicId" | "version" | "label">;

/**
 * "photo" fills a rounded frame. "cutout" has a transparent background and no
 * frame. "plate" is a cutout of a round plate seen from above, which may turn.
 */
export const TV_PHOTO_SHAPES = ["photo", "cutout", "plate"] as const;
export type TvPhotoShape = (typeof TV_PHOTO_SHAPES)[number];

export interface TvPhoto {
  src: string;
  shape: TvPhotoShape;
  /** A photo the cafe took of its own dish. */
  own?: boolean;
}

export interface TvMedia extends TvImage {
  shape: TvPhotoShape;
  /** "category:<slug>" for the photo beside a heading, "item:<id>" for a product. */
  target: string;
}

export interface TvMediaUrl {
  src: string;
  /** First frame, used when moving images are turned off. */
  still: string;
}

/** A finished menu picture, and the plates cut out of it. */
export interface TvCanvaUrls {
  image: string;
  plates: string[];
}

export interface TvPhotos {
  /** Website photo per product id. */
  products: Record<string, string>;
  /** Uploaded images per public ID. */
  media: Record<string, TvMediaUrl>;
  /** Website photos without their background, per product id. */
  cutouts?: Record<string, TvPhoto>;
  /** Uploaded background images per public ID, for the whole screen. */
  backdrops?: Record<string, string>;
  /** Finished menu pictures per public ID. */
  canva?: Record<string, TvCanvaUrls>;
  /** Finished menu videos per public ID. */
  canvaVideos?: Record<string, string>;
}

export const categoryTarget = (slug: string) => `category:${slug}`;
export const itemTarget = (id: string) => `item:${id}`;

export function isTvMediaPublicId(value: unknown): value is string {
  return typeof value === "string" && PUBLIC_ID.test(value);
}

export function isTvMediaFormat(value: unknown): value is TvMediaFormat {
  return TV_MEDIA_FORMATS.some((format) => format === value);
}

export function normalizeTvImage(value: unknown): TvImage | null {
  if (typeof value !== "object" || value === null) return null;
  const { publicId, version, format, animated, label } = value as Record<string, unknown>;
  if (
    !isTvMediaPublicId(publicId) ||
    !Number.isSafeInteger(version) ||
    (version as number) < 1 ||
    !isTvMediaFormat(format)
  ) {
    return null;
  }
  return {
    publicId,
    version: version as number,
    format,
    animated: animated === true,
    label: typeof label === "string" ? label.slice(0, 80) : "",
  };
}

export function normalizeTvVideo(value: unknown): TvVideo | null {
  if (typeof value !== "object" || value === null) return null;
  const { publicId, version, label } = value as Record<string, unknown>;
  return isTvMediaPublicId(publicId) && Number.isSafeInteger(version) && (version as number) > 0
    ? {
        publicId,
        version: version as number,
        label: typeof label === "string" ? label.slice(0, 80) : "",
      }
    : null;
}

export function normalizeTvMedia(value: unknown): TvMedia[] {
  if (!Array.isArray(value)) return [];
  const media: TvMedia[] = [];
  for (const entry of value) {
    const image = normalizeTvImage(entry);
    const target: unknown = image && entry.target;
    if (
      !image ||
      typeof target !== "string" ||
      !TARGET.test(target) ||
      media.some((known) => known.publicId === image.publicId)
    ) {
      continue;
    }
    const shape = TV_PHOTO_SHAPES.find((option) => option === entry.shape) ?? "photo";
    media.push({ ...image, target, shape });
  }
  return media.slice(0, MAX_MEDIA);
}

/** A product has one image; a category heading can take turns between several. */
export function assignTvMedia(media: TvMedia[], added: TvMedia): TvMedia[] {
  const others = media.filter(
    (entry) =>
      entry.publicId !== added.publicId &&
      !(added.target.startsWith("item:") && entry.target === added.target),
  );
  return [...others, added];
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...Array.from(bytes.subarray(start, end)));
}

/** Counts up to two frames, which is enough to know a GIF moves. */
function isAnimatedGif(bytes: Uint8Array) {
  const tableSize = (flags: number) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);
  let at = 13 + tableSize(bytes[10]);
  let frames = 0;
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === 0x2c) {
      frames += 1;
      if (frames > 1) return true;
      at += 10 + tableSize(bytes[at + 9]) + 1;
    } else if (block === 0x21) {
      at += 2;
    } else {
      return false;
    }
    while (bytes[at] > 0) at += bytes[at] + 1;
    at += 1;
  }
  return false;
}

/** Whether a PNG or WebP file can have a transparent background. */
export function hasTransparency(bytes: Uint8Array) {
  if (ascii(bytes, 1, 4) === "PNG") return bytes[25] === 4 || bytes[25] === 6;
  return ascii(bytes, 12, 16) === "VP8X" && (bytes[20] & 0x10) !== 0;
}

/** Whether the first bytes are those of an MP4 file; a renamed QuickTime file is refused. */
export function isMp4(bytes: Uint8Array) {
  return ascii(bytes, 4, 8) === "ftyp" && ascii(bytes, 8, 12) !== "qt  ";
}

/** Reads the file itself, so a renamed video or document is refused. */
export function inspectTvImage(
  bytes: Uint8Array,
): { format: TvMediaFormat; animated: boolean } | null {
  if (bytes.length < 21) return null;
  if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) {
    return { format: "gif", animated: isAnimatedGif(bytes) };
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    const animated = ascii(bytes, 12, 16) === "VP8X" && (bytes[20] & 0x02) !== 0;
    return { format: "webp", animated };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: "jpg", animated: false };
  }
  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") {
    return { format: "png", animated: false };
  }
  return null;
}
