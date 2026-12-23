"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  TV_CANVA_PLATES,
  TV_CANVA_PLATE_SIZE,
  TV_CANVA_SIZE,
  type TvCanvaView,
} from "@/lib/tv/tv-canva";
import TvPhotoSlot, { RETRY_MS, loadImage } from "./TvPhotoSlot";
import styles from "./TvCanva.module.css";

/** Matches the fade in TvCanva.module.css. */
const FADE_MS = 900;

/** Picture pixels to screen size. */
const px = (value: number) => `calc(var(--u) * ${value / 2})`;

const PICTURE_SIZE = {
  "--width": TV_CANVA_SIZE.width / 2,
  "--height": TV_CANVA_SIZE.height / 2,
} as CSSProperties;

/** One picture, invisible until it has fully loaded. The plates are small images of their own. */
function Picture({
  background,
  onReady,
  view,
}: {
  background: string;
  onReady: () => void;
  view: TvCanvaView;
}) {
  const { image, plates, spinSeconds } = view;
  const frame = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const loaded = await loadImage(image);
        if (stopped) return;
        frame.current?.replaceChildren(loaded);
        setReady(true);
        readyRef.current();
      } catch {
        if (!stopped) timer = setTimeout(() => void load(), RETRY_MS);
      }
    }
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [image]);

  return (
    <div className={styles.layer} style={{ background }} data-ready={ready} data-tv-canva>
      <div className={styles.picture} style={PICTURE_SIZE}>
        <div ref={frame} className={styles.image} />
        {ready && spinSeconds > 0
          ? TV_CANVA_PLATES.map(({ left, top }, index) => (
              <div
                key={plates[index]}
                className={styles.plate}
                data-tv-plate
                style={{
                  left: px(left),
                  top: px(top),
                  width: px(TV_CANVA_PLATE_SIZE),
                  height: px(TV_CANVA_PLATE_SIZE),
                  animationDuration: `${spinSeconds}s`,
                }}
              >
                <TvPhotoSlot photos={[plates[index]]} className={styles.plateImage} />
              </div>
            ))
          : null}
      </div>
    </div>
  );
}

/**
 * The Canva menu on top of the live one. A new picture loads out of sight and
 * then fades in over the old one; one that cannot load changes nothing.
 */
export default function TvCanva({
  background,
  onShown,
  view,
}: {
  background: string;
  /** True once a picture covers the live menu. */
  onShown: (shown: boolean) => void;
  view: TvCanvaView;
}) {
  // Loaded pictures, newest last. There are two only while one fades in.
  const [loaded, setLoaded] = useState<TvCanvaView[]>([]);
  const shownRef = useRef(onShown);
  shownRef.current = onShown;
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      shownRef.current(false);
    },
    [],
  );

  function handleReady(ready: TvCanvaView) {
    shownRef.current(true);
    setLoaded((all) => [...all.filter(({ image }) => image !== ready.image), ready]);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLoaded((all) => all.slice(-1)), FADE_MS + 100);
  }

  const waiting = loaded.every(({ image }) => image !== view.image);
  return (
    <>
      {(waiting ? [...loaded, view] : loaded).map((layer) => (
        <Picture
          key={layer.image}
          background={background}
          onReady={() => handleReady(layer)}
          view={{ ...layer, spinSeconds: view.spinSeconds }}
        />
      ))}
    </>
  );
}
