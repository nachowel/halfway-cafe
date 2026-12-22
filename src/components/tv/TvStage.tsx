import type { CSSProperties } from "react";

import { formatQrMenuPrice } from "@/lib/qr-menu-data";
import {
  TV_BOARD,
  type TvBoard,
  type TvBoardBlock,
  type TvBoardItem,
  type TvBoardZone,
} from "@/lib/tv/tv-board";
import type { TvConfig } from "@/lib/tv/tv-config";
import { getTvTheme } from "@/lib/tv/tv-theme";
import TvPhotoSlot from "./TvPhotoSlot";
import styles from "./TvStage.module.css";

function Prices({ item, labels }: { item: TvBoardItem; labels: TvBoardBlock["priceLabels"] }) {
  const single = item.prices.find((price) => price.label === null);
  if (single || labels.length === 0) {
    return <span className={styles.price}>{formatQrMenuPrice((single ?? item.prices[0]).value)}</span>;
  }
  return labels.map((label) => {
    const price = item.prices.find((option) => option.label === label);
    return (
      <span key={label} className={styles.price}>
        {price ? formatQrMenuPrice(price.value) : "–"}
      </span>
    );
  });
}

function Block({ block }: { block: TvBoardBlock }) {
  return (
    <section className={styles.block}>
      <h2 className={styles.heading}>{block.name}</h2>
      {block.note ? <p className={styles.note}>{block.note}</p> : null}
      {block.priceLabels.length > 0 ? (
        <div className={styles.labels} aria-hidden="true">
          {block.priceLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      ) : null}
      <div
        className={`${styles.columns} ${block.priceLabels.length > 0 ? styles.table : ""}`}
      >
        {block.columns.map((items) => (
          <ul key={items[0].id}>
            {items.map((item) => (
              <li key={item.id} className={styles.row} data-tv-item={item.id}>
                <div className={styles.line}>
                  <span className={styles.name}>{item.name}</span>
                  <Prices item={item} labels={block.priceLabels} />
                </div>
                {item.description ? (
                  <p className={styles.description}>{item.description}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}

function Zone({ zone, order }: { zone: TvBoardZone; order: number }) {
  return (
    <div className={styles.zone} style={{ "--spread": zone.rowSpread } as CSSProperties}>
      {zone.blocks.map((block) => (
        <Block key={block.slug} block={block} />
      ))}
      {zone.photos ? <TvPhotoSlot photos={zone.photos} order={order} /> : null}
    </div>
  );
}

/** Colours become --tv-*, design sizes --m-* and --b-* (unitless design pixels). */
function stageVariables(config: TvConfig, board: TvBoard | null) {
  return Object.fromEntries([
    ...Object.entries(getTvTheme(config)).map(([key, value]) => [`--tv-${key}`, value]),
    ...Object.entries(TV_BOARD).map(([key, value]) => [`--b-${key}`, value]),
    ...Object.entries(board?.metrics ?? {}).map(([key, value]) => [`--m-${key}`, value]),
  ]) as CSSProperties;
}

/**
 * The 1920x1080 menu board, used by both the TV and the admin preview. The
 * parent sets --u, the size of one design pixel.
 */
export default function TvStage({
  board,
  config,
  connectionLost = false,
  logoSrc,
}: {
  board: TvBoard | null;
  config: TvConfig;
  connectionLost?: boolean;
  logoSrc: string;
}) {
  return (
    <div
      className={styles.stage}
      style={stageVariables(config, board)}
      data-template={config.template}
      data-tv-stage
    >
      {board ? (
        <>
          <div className={styles.header}>
            {config.showLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.logo} src={logoSrc} alt="" />
            ) : null}
            <div>
              <p className={styles.brandName}>Halfway Cafe</p>
              <p className={styles.tagline}>Freshly made, every day</p>
            </div>
            <p className={styles.allergens}>
              <strong>Allergies?</strong> Please speak to our staff before ordering.
            </p>
          </div>

          <div className={styles.body} data-tv-body>
            <Zone zone={board.wide} order={2} />
            <Zone zone={board.narrow} order={3} />
          </div>

          <div className={styles.rail}>
            {board.railPhotos.map((photos, index) => (
              <TvPhotoSlot key={index} photos={photos} order={index} />
            ))}
            {config.showQr ? (
              <div className={styles.qr}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/tv/qr-menu.svg" alt="QR code for the Halfway Cafe menu" />
                <p>Scan for full menu</p>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className={styles.message}>
          <h2>Please order with our team</h2>
          <p>Our menu screen is updating. A member of staff will be happy to help.</p>
        </div>
      )}

      {connectionLost ? (
        <p className={styles.notice} role="status">
          {board ? "Reconnecting – showing our last saved menu" : "Reconnecting…"}
        </p>
      ) : null}
    </div>
  );
}
