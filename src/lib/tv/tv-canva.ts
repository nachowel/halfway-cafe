import type { TvConfig } from "./tv-config.ts";
import type { TvCanvaUrls, TvImage, TvPhotos } from "./tv-media.ts";

/**
 * A finished menu picture made in Canva. The plate positions below are
 * measured on a picture of exactly this size, and are only used on TV 1.
 */
export const TV_CANVA_SIZE = { width: 3840, height: 2150 } as const;

const PLATE_DIAMETER = 352;
/** Keeps the edge of the turning part inside the still plate below it. */
const PLATE_TRIM = 4;

/** Side of the square that is cut out and shown as a circle. */
export const TV_CANVA_PLATE_SIZE = PLATE_DIAMETER - 2 * PLATE_TRIM;

/** Left and top of each cut-out, in picture pixels. */
export const TV_CANVA_PLATES = [
  [118, 236],
  [636, 217],
  [1200, 233],
  [1746, 230],
  [2285, 233],
  [2828, 239],
  [3370, 239],
].map(([left, top]) => ({ left: left + PLATE_TRIM, top: top + PLATE_TRIM }));

export interface TvCanvaView {
  /** One picture, or two that take turns. Never empty. */
  pictures: TvCanvaUrls[];
  swapMinutes: number;
  /** Time for one full turn of a plate; 0 keeps them still. */
  spinSeconds: number;
  /** Plays over the pictures once it has loaded. */
  video: string | null;
}

type CanvaConfig = Pick<
  TvConfig,
  | "boardMode"
  | "canvaImage"
  | "canvaImage2"
  | "canvaShow"
  | "canvaSwapMinutes"
  | "canvaSpinSeconds"
  | "canvaVideo"
>;

/** The uploaded pictures this TV shows, in order. A missing one gives way to the other. */
export function getTvCanvaImages(config: CanvaConfig): TvImage[] {
  if (config.boardMode !== "canva") return [];
  const { canvaImage: first, canvaImage2: second, canvaShow } = config;
  const images = canvaShow === "second" ? [second, first] : [first, second];
  const uploaded = images.filter((image): image is TvImage => Boolean(image));
  return canvaShow === "both" ? uploaded : uploaded.slice(0, 1);
}

/** Null when this TV shows the live menu, also when no picture can be delivered. */
export function getTvCanvaView(
  config: CanvaConfig,
  photos: Pick<TvPhotos, "canva" | "canvaVideos">,
): TvCanvaView | null {
  const pictures = getTvCanvaImages(config).flatMap(
    ({ publicId }) => photos.canva?.[publicId] ?? [],
  );
  return pictures.length > 0
    ? {
        pictures,
        swapMinutes: config.canvaSwapMinutes,
        spinSeconds: config.canvaSpinSeconds,
        video: (config.canvaVideo && photos.canvaVideos?.[config.canvaVideo.publicId]) ?? null,
      }
    : null;
}

export function isTvCanvaSize({ width, height }: { width: number; height: number }) {
  return width === TV_CANVA_SIZE.width && height === TV_CANVA_SIZE.height;
}
