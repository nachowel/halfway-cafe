"use client";

import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";

import { cafeTime, isPromotionDue, type TvPromotionView } from "@/lib/tv/tv-promotions";
import { createTvShow } from "@/lib/tv/tv-show";
import styles from "./TvPlayer.module.css";
import TvPromotionStage from "./TvPromotionStage";
import TvStage from "./TvStage";

/** Matches the fade in TvPlayer.module.css. */
const FADE_MS = 900;
const CLOCK_MS = 5_000;

interface Layer {
  id: string;
  phase: "loading" | "in" | "out";
}

type Show = ReturnType<typeof createTvShow>;

/**
 * The menu board, with promotions fading in on top of it. The board stays
 * mounted underneath, so it returns exactly as it was and is always there when
 * a promotion cannot be shown.
 */
export default function TvPlayer({
  clockOffset = 0,
  promotions,
  ...stage
}: ComponentProps<typeof TvStage> & {
  /** Correct time minus this device's time, in milliseconds. */
  clockOffset?: number;
  promotions: TvPromotionView[];
}) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const [now, setNow] = useState<string | null>(null);
  const waiting = useRef(new Map<string, (ready: boolean) => void>());
  const show = useRef<Show | null>(null);
  const { displayMode, menuSeconds } = stage.config;

  // Null until mounted, so the server and the browser first draw the same menu.
  useEffect(() => {
    const tick = () => setNow(cafeTime(Date.now() + clockOffset));
    tick();
    const id = setInterval(tick, CLOCK_MS);
    return () => clearInterval(id);
  }, [clockOffset]);

  // Without a verified menu there are no verified prices to advertise either.
  const due = useMemo(
    () =>
      now !== null && stage.board
        ? promotions.filter((promotion) => isPromotionDue(promotion, now))
        : [],
    [promotions, now, stage.board],
  );

  useEffect(() => {
    const resolvers = waiting.current;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const drop = (keep: (layer: Layer) => boolean) => setLayers((all) => all.filter(keep));
    const controller = createTvShow({
      prepare: (id) =>
        new Promise<boolean>((resolve) => {
          resolvers.set(id, (ready) => {
            resolvers.delete(id);
            if (!ready) drop((layer) => layer.id !== id);
            resolve(ready);
          });
          setLayers((all) => [
            ...all.filter((layer) => layer.id !== id),
            { id, phase: "loading" },
          ]);
        }),
      onShow: (id) => {
        setLayers((all) =>
          all.map((layer) => {
            if (layer.id === id) return { ...layer, phase: "in" };
            // Going back to the menu fades out; a next promotion covers the old one.
            return id === null && layer.phase === "in" ? { ...layer, phase: "out" } : layer;
          }),
        );
        const timer = setTimeout(() => {
          timers.delete(timer);
          drop((layer) => layer.id === id || layer.phase === "loading");
        }, FADE_MS + 100);
        timers.add(timer);
      },
    });
    show.current = controller;
    return () => {
      controller.stop();
      timers.forEach(clearTimeout);
      resolvers.clear();
      show.current = null;
      setLayers([]);
    };
  }, []);

  useEffect(() => {
    show.current?.update({ mode: displayMode, menuSeconds, promotions: due });
    // Drops one that is no longer wanted while it loads; it may never report back.
    waiting.current.forEach((settle, id) => {
      if (displayMode === "menu" || !due.some((promotion) => promotion.id === id)) settle(false);
    });
  }, [displayMode, menuSeconds, due]);

  const covered = layers.some((layer) => layer.phase === "in");
  return (
    <div className={styles.player} data-tv-showing={covered ? "promotion" : "menu"}>
      <div className={styles.menu} data-covered={covered}>
        <TvStage {...stage} />
      </div>
      {layers.map(({ id, phase }) => {
        const promotion = promotions.find((entry) => entry.id === id);
        return promotion ? (
          <div key={id} className={styles.layer} data-phase={phase}>
            <TvPromotionStage
              logoSrc={stage.logoSrc}
              promotion={promotion}
              onReady={(ready) => waiting.current.get(id)?.(ready)}
            />
          </div>
        ) : null;
      })}
    </div>
  );
}
