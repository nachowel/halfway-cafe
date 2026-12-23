import type { TvConfig } from "./tv-config.ts";
import type { TvCanvaUrls, TvPhotos } from "./tv-media.ts";

/**
 * A finished menu picture for TV 1, made in Canva. The plate positions below
 * are measured on a picture of exactly this size.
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

export interface TvCanvaView extends TvCanvaUrls {
  /** Time for one full turn of a plate; 0 keeps them still. */
  spinSeconds: number;
}

/** Null when this TV shows the live menu, also when the picture cannot be delivered. */
export function getTvCanvaView(
  config: Pick<TvConfig, "boardMode" | "canvaImage" | "canvaSpinSeconds">,
  photos: Pick<TvPhotos, "canva">,
): TvCanvaView | null {
  if (config.boardMode !== "canva" || !config.canvaImage) return null;
  const urls = photos.canva?.[config.canvaImage.publicId];
  return urls ? { ...urls, spinSeconds: config.canvaSpinSeconds } : null;
}

export function isTvCanvaSize({ width, height }: { width: number; height: number }) {
  return width === TV_CANVA_SIZE.width && height === TV_CANVA_SIZE.height;
}
