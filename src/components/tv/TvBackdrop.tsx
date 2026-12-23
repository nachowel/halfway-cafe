import type { CSSProperties } from "react";

import type { TvConfig, TvSmokeSpeed } from "@/lib/tv/tv-config";
import styles from "./TvBackdrop.module.css";

/** Multiplies every duration; still pauses the smoke where it is. */
const DURATIONS: Record<TvSmokeSpeed, number> = { still: 1, slow: 1.8, normal: 1, fast: 0.55 };

/**
 * Smoke and light behind the menu: one small image, shown enlarged, and soft
 * gradients. Only `transform` moves, so a TV never has to redraw them.
 */
export default function TvBackdrop({ config, src }: { config: TvConfig; src: string | null }) {
  return (
    <div className={styles.backdrop} aria-hidden="true" data-tv-backdrop>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className={styles.image}
          style={{ opacity: config.backdropStrength / 100 }}
        />
      ) : null}
      {config.smoke ? (
        <div
          className={styles.smoke}
          data-moving={config.smokeSpeed !== "still"}
          style={
            {
              opacity: config.smokeStrength / 100,
              "--time": DURATIONS[config.smokeSpeed],
            } as CSSProperties
          }
        >
          <div className={styles.light} />
          <div className={styles.light} />
          {/* Each cloud is two copies in a row, so the loop has no visible seam. */}
          {["near", "near", "far", "far"].map((depth, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={index}
              src={`/tv/smoke/${config.template}.webp`}
              alt=""
              className={styles.cloud}
              data-depth={depth}
              data-second={index % 2 === 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
