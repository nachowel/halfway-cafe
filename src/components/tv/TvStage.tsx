import type { CSSProperties } from "react";

import { formatQrMenuPrice } from "@/lib/qr-menu-data";
import type { TvMenuBlock, TvMenuItem, TvMenuPage } from "@/lib/tv/tv-menu-pages";
import styles from "./TvStage.module.css";

function BlockHeading({ block }: { block: TvMenuBlock }) {
  return (
    <>
      <h2 className={styles.heading}>
        {block.name}
        {block.continued ? <span className={styles.continued}>continued</span> : null}
      </h2>
      {block.note ? <p className={styles.note}>{block.note}</p> : null}
    </>
  );
}

function ItemText({ item }: { item: TvMenuItem }) {
  return (
    <>
      <span className={styles.name}>{item.name}</span>
      {item.description ? (
        <span className={styles.description}>{item.description}</span>
      ) : null}
    </>
  );
}

function MenuPage({ page }: { page: TvMenuPage }) {
  if (page.layout === "table") {
    const { block, priceLabels } = page;
    return (
      <section>
        <BlockHeading block={block} />
        <table className={styles.table}>
          <thead>
            <tr>
              <th aria-label="Item" />
              {priceLabels.map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.items.map((item) => {
              const single = item.prices.find((price) => price.label === null);
              return (
                <tr key={item.id} data-tv-item={item.id}>
                  <td className={styles.tableText}>
                    <ItemText item={item} />
                  </td>
                  {single ? (
                    <td className={styles.price} colSpan={priceLabels.length}>
                      {formatQrMenuPrice(single.value)}
                    </td>
                  ) : (
                    priceLabels.map((label) => {
                      const price = item.prices.find((option) => option.label === label);
                      return (
                        <td key={label} className={styles.price}>
                          {price ? formatQrMenuPrice(price.value) : "–"}
                        </td>
                      );
                    })
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    );
  }

  return (
    <div className={styles.columns}>
      {page.columns.map((blocks) => (
        <div key={blocks[0].key} className={styles.column}>
          {blocks.map((block) => (
            <section key={block.key} className={styles.block}>
              <BlockHeading block={block} />
              <ul>
                {block.items.map((item) => (
                  <li key={item.id} className={styles.row} data-tv-item={item.id}>
                    <div className={styles.rowText}>
                      <ItemText item={item} />
                    </div>
                    <span className={styles.price}>
                      {formatQrMenuPrice(item.prices[0].value)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function TvStage({
  connectionLost,
  logoSrc,
  page,
  pageCount,
  pageIndex,
  showQr,
}: {
  connectionLost: boolean;
  logoSrc: string;
  page: TvMenuPage | null;
  pageCount: number;
  pageIndex: number;
  showQr: boolean;
}) {
  return (
    <div className={styles.screen}>
      <div className={styles.stage}>
        <aside className={styles.rail}>
          <div className={styles.brand}>
            {/* Signed Cloudinary URLs are delivered directly, not through next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.logo} src={logoSrc} alt="" />
            <h1 className={styles.brandName}>Halfway Cafe</h1>
            <p className={styles.tagline}>Freshly made, every day</p>
          </div>

          {showQr ? (
            <div className={styles.qr}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/tv/qr-menu.svg" alt="QR code for the Halfway Cafe menu" />
              <p>Scan for full menu</p>
            </div>
          ) : null}

          <div className={styles.railFoot}>
            <p className={styles.allergens}>
              <strong>Allergies?</strong> Please speak to our staff before ordering.
            </p>
            {pageCount > 1 ? (
              <div className={styles.dots} aria-hidden="true">
                {Array.from({ length: pageCount }, (_, index) => (
                  <span key={index} data-active={index === pageIndex} />
                ))}
              </div>
            ) : null}
          </div>
        </aside>

        <main className={styles.content}>
          {page ? (
            <div
              key={pageIndex}
              className={styles.page}
              style={{ "--spread": page.rowSpread } as CSSProperties}
              data-tv-page={pageIndex}
            >
              <MenuPage page={page} />
            </div>
          ) : (
            <div className={styles.message}>
              <h2>Please order with our team</h2>
              <p>Our menu screen is updating. A member of staff will be happy to help.</p>
            </div>
          )}
        </main>

        {connectionLost ? (
          <p className={styles.notice} role="status">
            {page ? "Reconnecting – showing our last saved menu" : "Reconnecting…"}
          </p>
        ) : null}
      </div>
    </div>
  );
}
