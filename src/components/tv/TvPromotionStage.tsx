import type { CSSProperties } from "react";

import {
  TV_PROMOTION_HEADLINES,
  TV_PROMOTION_TEXT,
  getPromotionTitleSize,
  type TvPromotionView,
} from "@/lib/tv/tv-promotions";
import TvPhotoSlot from "./TvPhotoSlot";
import styles from "./TvPromotionStage.module.css";

/** One 1920x1080 promotion. The parent sets --u, as for the menu board. */
export default function TvPromotionStage({
  logoSrc,
  onReady,
  promotion,
}: {
  logoSrc: string;
  onReady?: (ready: boolean) => void;
  promotion: TvPromotionView;
}) {
  const { template, title, subtitle, description, price, photo } = promotion;
  const sizes = Object.fromEntries([
    ...Object.entries(TV_PROMOTION_TEXT).map(([key, value]) => [`--p-${key}`, value]),
    ["--p-title", getPromotionTitleSize(promotion)],
  ]) as CSSProperties;

  return (
    <div
      className={styles.stage}
      style={sizes}
      data-template={template}
      data-photo={photo !== null}
      data-tv-promotion={promotion.id}
    >
      <TvPhotoSlot photos={photo ? [photo] : []} className={styles.photo} onReady={onReady} />
      <div className={styles.text}>
        <p className={styles.kicker}>{TV_PROMOTION_HEADLINES[template]}</p>
        <h2 className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        {description ? <p className={styles.description}>{description}</p> : null}
        {price ? <p className={styles.price}>{price}</p> : null}
      </div>
      <div className={styles.brand}>
        <TvPhotoSlot photos={[logoSrc]} className={styles.logo} />
        <span>Halfway Cafe</span>
      </div>
      <p className={styles.allergens}>
        <strong>Allergies?</strong> Please speak to our staff before ordering.
      </p>
    </div>
  );
}
