"use client";

import { useEffect, useRef } from "react";

import styles from "./TvStage.module.css";

const FADE_MS = 1200;
const LOAD_TIMEOUT_MS = 45_000;
export const RETRY_MS = 60_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Resolves only when the whole image has arrived and can be painted at once. */
export async function loadImage(src: string) {
  const image = new Image();
  image.alt = "";
  image.src = src;
  await Promise.race([
    image.decode(),
    wait(LOAD_TIMEOUT_MS).then(() => Promise.reject(new Error("Image timed out"))),
  ]);
  return image;
}

/** Fades the new image in on top, then removes what it covered. */
async function reveal(frame: HTMLElement, image: HTMLImageElement) {
  frame.append(image);
  frame.dataset.empty = "false";
  await image
    .animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-in-out" })
    .finished.catch(() => undefined);
  while (image.parentElement && image.previousSibling) image.previousSibling.remove();
}

/**
 * The only moving part of the board: photos, GIFs or animated WebPs in a small
 * fixed frame. The current image stays until the next one has fully loaded, and
 * the frame is invisible until its first image is ready. The images are placed
 * outside React, so a change never re-renders the menu text.
 */
export default function TvPhotoSlot({
  photos,
  seconds = 10,
  order = 0,
  className,
  onReady,
}: {
  photos: string[];
  seconds?: number;
  /** Staggers the frames so they do not all change at once. */
  order?: number;
  className: string;
  /** True when an image is fully visible, false when none can load. */
  onReady?: (ready: boolean) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  // A menu refresh sends the same photos in a new array; keep playing.
  const list = photos.join("\n");

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const report = (ready: boolean) => readyRef.current?.(ready);
    const sources = list ? list.split("\n") : [];
    if (sources.length === 0) {
      report(true);
      frame.replaceChildren();
      frame.dataset.empty = "true";
      return;
    }

    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const retryAt = new Map<string, number>();

    async function play(position: number, failures: number) {
      const src = sources[position % sources.length];
      const current = frame!.lastElementChild?.getAttribute("src");
      let shown = src === current;
      if (!shown && (retryAt.get(src) ?? 0) <= Date.now()) {
        try {
          const image = await loadImage(src);
          if (stopped) return;
          void reveal(frame!, image).then(() => report(true));
          shown = true;
        } catch {
          retryAt.set(src, Date.now() + RETRY_MS);
        }
      }
      if (stopped || (shown && sources.length === 1)) return;

      const missed = shown ? 0 : failures + 1;
      const everyImageFailed = missed >= sources.length;
      if (everyImageFailed) report(false);
      const stagger = position === 0 ? order * 1500 : 0;
      timer = setTimeout(
        () => void play(position + 1, everyImageFailed ? 0 : missed),
        everyImageFailed ? RETRY_MS : shown ? seconds * 1000 + stagger : 0,
      );
    }

    void play(0, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [list, order, seconds]);

  return (
    <div ref={frameRef} className={`${styles.photo} ${className}`} data-tv-photo data-empty="true" />
  );
}
