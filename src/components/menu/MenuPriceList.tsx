import Link from "next/link";

import { SET_BREAKFAST_NOTE } from "@/lib/menu-notes";
import { formatQrMenuPrice, getQrMenuPriceOptions, type QrMenuCategory } from "@/lib/qr-menu-data";

/** Every dish with its price as plain text, from the same data as the other menus. */
export default function MenuPriceList({ categories }: { categories: QrMenuCategory[] }) {
  if (categories.length === 0) return null;

  return (
    <section className="bg-[#FAF8F5] px-4 py-10 md:px-8 md:py-16">
      <div className="mx-auto max-w-7xl">
        <h2 className="font-playfair text-3xl font-bold text-text md:text-4xl">Menu and Prices</h2>
        <div className="mt-6 gap-6 lg:columns-2">
          {categories.map((category) => (
            <section
              key={category.id}
              className="mb-6 rounded-2xl border border-border bg-white box-decoration-clone p-5 md:p-7"
            >
              <h3 className="font-playfair text-2xl font-bold text-text">
                <Link
                  href={`/menu/${category.slug}`}
                  className="text-text no-underline hover:text-accent"
                >
                  {category.name}
                </Link>
              </h3>
              {category.slug === "breakfast" ? (
                <p className="mt-2 font-inter text-sm text-text-mid">{SET_BREAKFAST_NOTE}</p>
              ) : null}
              <ul className="mt-2">
                {category.products.map((product) => (
                  <li
                    key={product.id}
                    className="flex justify-between gap-5 border-b border-border break-inside-avoid py-3 font-inter last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-text">{product.name}</p>
                      {product.description ? (
                        <p className="mt-0.5 text-sm leading-6 text-text-mid">
                          {product.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right text-base font-bold text-accent-dark">
                      {getQrMenuPriceOptions(product).map(({ label, value }) => (
                        <p key={label ?? "price"}>
                          {label ? (
                            <span className="text-sm font-normal text-text-mid">{label} </span>
                          ) : null}
                          {formatQrMenuPrice(value)}
                        </p>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
