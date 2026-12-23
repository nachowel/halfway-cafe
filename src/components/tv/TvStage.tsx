import type { CSSProperties } from "react";

import { formatQrMenuPrice } from "@/lib/qr-menu-data";
import {
  TV_BOARD,
  type TvBoard,
  type TvBoardBlock,
  type TvBoardCard,
  type TvBoardColumn,
  type TvBoardItem,
} from "@/lib/tv/tv-board";
import type { TvConfig } from "@/lib/tv/tv-config";
import { getTvTheme } from "@/lib/tv/tv-theme";
import type { TvPhoto } from "@/lib/tv/tv-media";
import TvBackdrop from "./TvBackdrop";
import TvPhotoSlot from "./TvPhotoSlot";
import styles from "./TvStage.module.css";

/** Photos in one area; the shape of the first one decides whether it has a frame. */
function Photos({ photos, className, ...slot }: {
  photos: TvPhoto[];
  className: string;
  seconds?: number;
  order?: number;
}) {
  return (
    <TvPhotoSlot
      {...slot}
      photos={photos.map(({ src }) => src)}
      className={`${className} ${photos[0].shape === "photo" ? styles.framed : styles.cutout}`}
    />
  );
}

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

function Card({ card, logoSrc, spin }: { card: TvBoardCard; logoSrc: string; spin: boolean }) {
  return (
    <li className={styles.card} data-tv-item={card.id}>
      <div className={styles.cardPhotoArea}>
        {card.photo ? (
          <div className={spin && card.photo.shape === "plate" ? styles.spin : undefined}>
            <Photos photos={[card.photo]} className={styles.cardPhoto} />
          </div>
        ) : (
          <div className={styles.noPhoto}>
            <TvPhotoSlot photos={[logoSrc]} className={styles.logo} />
          </div>
        )}
      </div>
      <div className={styles.cardLine}>
        <p className={styles.cardName}>{card.name}</p>
        <p className={styles.cardPrice}>{formatQrMenuPrice(card.prices[0].value)}</p>
      </div>
      {card.description ? <p className={styles.cardDescription}>{card.description}</p> : null}
    </li>
  );
}

const px = (value: number) => `calc(var(--u) * ${value})`;

function Block({
  block,
  order,
  seconds,
}: {
  block: TvBoardBlock;
  order: number;
  seconds: number;
}) {
  return (
    <section className={styles.block} data-tv-block={block.slug}>
      <h2 className={styles.heading} style={{ height: px(block.headingBox) }}>
        {block.name}
      </h2>
      {block.note ? <p className={styles.note}>{block.note}</p> : null}
      {block.priceLabels.length > 0 ? (
        <div className={styles.labels} aria-hidden="true">
          {block.priceLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      ) : null}
      <div className={`${styles.lists} ${block.priceLabels.length > 0 ? styles.table : ""}`}>
        {block.lists.map((items) => (
          <ul key={items[0].id}>
            {items.map((item) => (
              <li key={item.id} className={styles.row} data-tv-item={item.id}>
                <div className={styles.line}>
                  <span className={styles.name}>
                    <span>{item.name}</span>
                  </span>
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
      {block.spots.map((spot, index) => (
        <div
          key={index}
          className={styles.spot}
          style={{
            left: px(spot.x),
            top: px(spot.y),
            width: px(spot.width),
            height: px(spot.height),
          }}
        >
          <Photos
            photos={spot.photos}
            seconds={seconds}
            order={order + index * 2}
            className={styles.fill}
          />
        </div>
      ))}
      {block.rail.length > 0 ? (
        <div className={styles.rail}>
          {block.rail.map((photos, index) => (
            <Photos
              key={index}
              photos={photos}
              seconds={seconds}
              order={order + index * 2}
              className={styles.railPhoto}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Column({
  column,
  order,
  seconds,
}: {
  column: TvBoardColumn;
  order: number;
  seconds: number;
}) {
  return (
    <div
      className={styles.column}
      data-rail={column.listWidth !== null}
      style={
        {
          "--spread": column.rowSpread,
          "--gap-spread": column.gapSpread,
          "--list": column.listWidth ?? undefined,
        } as CSSProperties
      }
    >
      {column.blocks.map((block, index) => (
        <Block key={block.slug} block={block} order={order + index} seconds={seconds} />
      ))}
      {column.strip ? (
        <div
          className={styles.strip}
          style={{ height: `calc(var(--u) * ${column.strip.height})` }}
        >
          {column.strip.slots.map((photos, index) => (
            <Photos
              key={index}
              photos={photos}
              seconds={seconds}
              order={order + index + 2}
              className={styles.stripPhoto}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Colours become --tv-*, design sizes --m-* and --b-* (unitless design pixels). */
function stageVariables(config: TvConfig, board: TvBoard | null) {
  return Object.fromEntries([
    ["--spin-seconds", `${config.spinSeconds}s`],
    ["--spin-direction", config.spinDirection === "right" ? "normal" : "reverse"],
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
  backdropSrc = null,
  board,
  config,
  connectionLost = false,
  logoSrc,
}: {
  /** Uploaded background image. */
  backdropSrc?: string | null;
  board: TvBoard | null;
  config: TvConfig;
  connectionLost?: boolean;
  logoSrc: string;
}) {
  return (
    <div className={styles.stage} style={stageVariables(config, board)} data-tv-stage>
      <TvBackdrop config={config} src={backdropSrc} />
      {board ? (
        <>
          <div className={styles.header}>
            {config.showLogo ? (
              <TvPhotoSlot photos={[logoSrc]} className={styles.logo} />
            ) : null}
            <p className={styles.brandName}>Halfway Cafe</p>
            {board.cardsHeading ? (
              <div className={styles.cardsHeading}>
                <h2>{board.cardsHeading.name}</h2>
                <p>{board.cardsHeading.note}</p>
              </div>
            ) : null}
            <p className={styles.allergens}>
              <strong>Allergies?</strong> Please speak to our staff before ordering.
            </p>
          </div>

          <div className={styles.body} data-tv-body>
            {board.cards.length > 0 ? (
              <ul className={styles.cards}>
                {board.cards.map((card) => (
                  <Card key={card.id} card={card} logoSrc={logoSrc} spin={config.spin} />
                ))}
              </ul>
            ) : null}
            <div
              className={styles.columns}
              data-photo-side={config.photoSide}
              style={{
                gridTemplateColumns: board.columnWidths
                  .map((width) => `minmax(0, ${width}fr)`)
                  .join(" "),
              }}
            >
              {board.columns.map((column, index) => (
                <Column
                  key={column.blocks[0].slug}
                  column={column}
                  order={index}
                  seconds={config.photoSeconds}
                />
              ))}
            </div>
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
