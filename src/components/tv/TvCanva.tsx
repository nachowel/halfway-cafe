"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import {
  TV_CANVA_PLATES,
  TV_CANVA_PLATE_SIZE,
  TV_CANVA_SIZE,
  type TvCanvaView,
} from "@/lib/tv/tv-canva";
import { createTvCanvaShow, type TvCanvaLoaded } from "@/lib/tv/tv-canva-show";
import type { TvCanvaUrls } from "@/lib/tv/tv-media";
import TvPhotoSlot, { loadImage } from "./TvPhotoSlot";
import styles from "./TvCanva.module.css";

/** Matches the fade in TvCanva.module.css. */
const FADE_MS = 900;

/** Picture pixels to screen size. */
const px = (value: number) => `calc(var(--u) * ${value / 2})`;

const PICTURE_SIZE = {
  "--width": TV_CANVA_SIZE.width / 2,
  "--height": TV_CANVA_SIZE.height / 2,
} as CSSProperties;

interface Layer {
  /** New each time, so a picture that returns fades in again. */
  key: number;
  picture: TvCanvaUrls;
  loaded: TvCanvaLoaded<HTMLImageElement>;
}

/** Holds an image that was loaded before, so it is on the screen at once. */
function Loaded({ className, image }: { className: string; image: HTMLImageElement }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    frame.current?.replaceChildren(image);
  }, [image]);
  return <div ref={frame} className={className} />;
}

/** One loaded picture, which fades in. The plates are small images of their own. */
function Picture({
  background,
  layer: { loaded, picture },
  spinSeconds,
}: {
  background: string;
  layer: Layer;
  spinSeconds: number;
}) {
  const plates = useRef<HTMLDivElement>(null);

  // Every plate turns from the moment the page opened, so its angle depends
  // only on the clock and is the same in both pictures.
  useLayoutEffect(() => {
    for (const plate of Array.from(plates.current?.children ?? [])) {
      for (const animation of plate.getAnimations()) animation.startTime = 0;
    }
  }, [spinSeconds]);

  return (
    <div className={styles.layer} style={{ background }} data-tv-canva={picture.image}>
      <div className={styles.picture} style={PICTURE_SIZE}>
        <Loaded image={loaded.image} className={styles.image} />
        <div ref={plates}>
          {spinSeconds > 0
            ? TV_CANVA_PLATES.map(({ left, top }, index) => {
                const plate = loaded.plates[index];
                return (
                  <div
                    key={picture.plates[index]}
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
                    {plate ? (
                      <Loaded image={plate} className={styles.plateImage} />
                    ) : (
                      <TvPhotoSlot
                        photos={[picture.plates[index]]}
                        className={styles.plateImage}
                      />
                    )}
                  </div>
                );
              })
            : null}
        </div>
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
  view: { pictures, spinSeconds, swapMinutes },
}: {
  background: string;
  /** True once a picture covers the live menu. */
  onShown: (shown: boolean) => void;
  view: TvCanvaView;
}) {
  // Newest last. There are two only while one fades in.
  const [layers, setLayers] = useState<Layer[]>([]);
  const shownRef = useRef(onShown);
  shownRef.current = onShown;
  const show = useRef<ReturnType<typeof createTvCanvaShow<HTMLImageElement>> | null>(null);

  useEffect(() => {
    let key = 0;
    let timer: ReturnType<typeof setTimeout>;
    const controller = createTvCanvaShow({
      load: loadImage,
      prepare: (image) => image.decode(),
      onShow: (picture, loaded) => {
        shownRef.current(true);
        const layer = { key: (key += 1), picture, loaded };
        setLayers((all) => [...all.slice(-1), layer]);
        clearTimeout(timer);
        timer = setTimeout(() => setLayers([layer]), FADE_MS + 100);
      },
    });
    show.current = controller;
    return () => {
      controller.stop();
      clearTimeout(timer);
      show.current = null;
      setLayers([]);
      shownRef.current(false);
    };
  }, []);

  useEffect(() => {
    show.current?.update(pictures, swapMinutes);
  }, [pictures, swapMinutes]);

  return (
    <>
      {layers.map((layer) => (
        <Picture
          key={layer.key}
          background={background}
          layer={layer}
          spinSeconds={spinSeconds}
        />
      ))}
    </>
  );
}
