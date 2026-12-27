import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { Fragment } from "react";

import { SET_BREAKFAST_NOTE } from "@/lib/menu-notes";
import { formatQrMenuPrice, getQrMenuPriceOptions } from "@/lib/qr-menu-data";
import { getQrMenuData } from "@/lib/qr-menu.server";
import {
  buildQrMenuSection,
  orderQrCategories,
  splitDrinks,
  type QrMenuRow,
  type QrMenuSection,
} from "@/lib/qr-menu-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QR Menu",
  description: "The current Halfway Cafe menu and prices.",
  alternates: {
    canonical: "/menu",
  },
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
};

/** One photo per category. A category without one shows only its name. */
const CATEGORY_PHOTOS: Record<string, string> = {
  breakfast: "/tv/own/all-day-breakfast.webp",
  "create-your-own-breakfast": "/tv/own/set4.webp",
  "alternative-breakfasts": "/tv/cutouts/extras-egg.webp",
  omelettes: "/tv/own/ham-omelette.webp",
  "pancakes-eggs": "/tv/own/pancake-breakfast-1.webp",
  sandwiches: "/tv/cutouts/sandwiches-bacon.webp",
  burgers: "/tv/cutouts/burgers-halfpounder.webp",
  "jacket-potatoes": "/tv/own/jacket-cheese-beans.webp",
  lunch: "/tv/own/lasagne.webp",
  panini: "/tv/cutouts/paninis-hampanini.webp",
  "sides-extras": "/tv/cutouts/extras-chips.webp",
  drinks: "/images/qr/drinks-hot-cold.webp",
  "drinks-hot": "/tv/cutouts/drinks-cappucino.webp",
  "drinks-cold": "/tv/cutouts/drinks-cansdrink.webp",
  "drinks-milkshakes": "/images/qr/milkshake.webp",
  "drinks-smoothies": "/images/qr/smoothie.webp",
  "kids-menu": "/tv/cutouts/kids-burger.webp",
  salads: "/images/qr/salad.webp",
};

/**
 * The address decides what is on screen: "#burgers" shows only the burgers,
 * anything else shows the categories. This works before any JavaScript loads,
 * and the phone's back button returns to the categories.
 */
const VIEW_STYLES = `
  html { scroll-behavior: auto; }
  .qr-section { display: none; scroll-margin-top: 100vh; }
  .qr-section:target { display: block; }
  .qr-section:target ~ .qr-home { display: none; }
`;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8872e] focus-visible:ring-offset-2";
const PRICE_CLASS = "font-inter text-base font-bold tabular-nums text-[#8a5a0c]";

function MenuUnavailable() {
  return (
    <div className="min-h-screen bg-[#f6f0e2] px-4 py-16 text-[#17352b]">
      <div className="mx-auto max-w-md text-center">
        <h1 className="font-playfair text-3xl font-bold">Menu temporarily unavailable</h1>
        <p className="mt-4 font-inter text-base leading-6 text-[#50645b]">
          We could not load the current prices. Please speak to a member of staff for today&apos;s
          menu.
        </p>
        <a
          href="/menu"
          className={`mt-6 inline-flex h-12 items-center rounded-full bg-[#14382d] px-6 font-inter text-sm font-bold text-white no-underline hover:text-white ${FOCUS_RING}`}
        >
          View the main menu
        </a>
      </div>
    </div>
  );
}

function CategoryTile({ section, wide = false }: { section: QrMenuSection; wide?: boolean }) {
  const photo = CATEGORY_PHOTOS[section.slug];

  return (
    <li className={wide ? "col-span-2" : undefined}>
      <a
        href={`#${section.slug}`}
        className={`flex h-full min-h-[92px] items-center rounded-2xl border border-[#dccfae] bg-[#fffaf0] px-1.5 py-2 text-center no-underline active:bg-[#f3e6c4] ${
          wide ? "gap-2" : "flex-col"
        } ${FOCUS_RING}`}
      >
        {photo ? (
          <span className={`relative block flex-1 ${wide ? "h-full" : "min-h-[42px] w-full"}`}>
            <Image
              src={photo}
              alt=""
              fill
              loading="eager"
              sizes={wide ? "240px" : "120px"}
              className="object-contain"
            />
          </span>
        ) : null}
        <span
          className={`flex min-h-[32px] items-center justify-center font-inter font-bold leading-4 text-[#17352b] ${
            wide ? "flex-1 text-lg" : `text-[13px] ${photo ? "mt-1" : "flex-1"}`
          }`}
        >
          {section.name}
        </span>
      </a>
    </li>
  );
}

function MenuRow({ row, section }: { row: QrMenuRow; section: QrMenuSection }) {
  const { product, description, prices } = row;
  const hasColumns = section.priceLabels.length > 0;

  return (
    <li
      data-qr-product-id={product.id}
      className="flex items-baseline justify-between gap-4 border-b border-[#ded3bd] py-3"
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-inter text-base font-semibold leading-snug">{product.name}</h3>
        {description ? (
          <p className="mt-0.5 font-inter text-sm leading-5 text-[#50645b]">{description}</p>
        ) : null}
      </div>
      {hasColumns ? (
        <div className="flex shrink-0">
          {prices.map((price, index) => (
            <p key={section.priceLabels[index]} className={`${PRICE_CLASS} w-[72px] text-right`}>
              <span className="sr-only">{section.priceLabels[index]} </span>
              {formatQrMenuPrice(price)}
            </p>
          ))}
        </div>
      ) : (
        <div className="shrink-0 text-right">
          {getQrMenuPriceOptions(product).map((option) => (
            <p key={option.label ?? "price"} className={PRICE_CLASS}>
              {option.label ? (
                <span className="mr-2 text-sm font-medium text-[#50645b]">{option.label}</span>
              ) : null}
              {formatQrMenuPrice(option.value)}
            </p>
          ))}
        </div>
      )}
    </li>
  );
}

function CategorySection({
  section,
  groups = [],
  next,
  parent,
}: {
  section: QrMenuSection;
  /** Smaller categories to choose from, shown in place of the products. */
  groups?: QrMenuSection[];
  next?: QrMenuSection;
  parent?: QrMenuSection;
}) {
  const photo = CATEGORY_PHOTOS[section.slug];
  const note = section.slug === "breakfast" ? SET_BREAKFAST_NOTE : section.note;

  return (
    <section
      id={section.slug}
      data-qr-category={section.slug}
      aria-labelledby={`${section.slug}-heading`}
      className="qr-section min-h-screen pb-28"
    >
      <div className="bg-[#14382d] text-white">
        <div className="mx-auto flex min-h-[104px] max-w-2xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <h2
              id={`${section.slug}-heading`}
              className="font-playfair text-[28px] font-bold leading-tight"
            >
              {section.name}
            </h2>
            {note ? (
              <p className="mt-1 font-inter text-sm leading-5 text-[#dfeae3]">{note}</p>
            ) : null}
          </div>
          {photo ? (
            <span className="relative block h-20 w-28 shrink-0">
              <Image src={photo} alt="" fill sizes="120px" className="object-contain" />
            </span>
          ) : null}
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 pt-1">
        {groups.length === 0 && section.priceLabels.length > 0 ? (
          <div aria-hidden="true" className="flex items-end justify-end pt-3">
            {section.priceLabels.map((label) => (
              <span
                key={label}
                className="w-[72px] text-right font-inter text-xs font-medium leading-4 text-[#50645b]"
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}

        {groups.length > 0 ? (
          <ul className="grid auto-rows-[176px] grid-cols-2 gap-3 pt-3">
            {groups.map((group) => (
              <CategoryTile key={group.id} section={group} />
            ))}
          </ul>
        ) : section.rows.length > 0 ? (
          <ul>
            {section.rows.map((row) => (
              <MenuRow key={row.product.id} row={row} section={section} />
            ))}
          </ul>
        ) : (
          <p className="py-6 font-inter text-base text-[#50645b]">
            Please ask a member of staff about today&apos;s selection.
          </p>
        )}
        <AllergyNote className="mt-5" />
      </div>

      <nav
        aria-label="Menu"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dccfae] bg-[#fffaf0] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex max-w-2xl gap-2.5">
          <a
            href="#categories"
            className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#14382d] px-4 font-inter text-[15px] font-bold text-white no-underline hover:text-white ${FOCUS_RING}`}
          >
            <LayoutGrid aria-hidden="true" className="h-[18px] w-[18px]" />
            All categories
          </a>
          {parent ? (
            <a
              href={`#${parent.slug}`}
              className={`flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-full border border-[#14382d] px-3 text-center font-inter text-sm font-bold leading-4 text-[#14382d] no-underline hover:text-[#14382d] ${FOCUS_RING}`}
            >
              <ChevronLeft aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
              All {parent.name.toLowerCase()}
            </a>
          ) : null}
          {next ? (
            <a
              href={`#${next.slug}`}
              className={`flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-full border border-[#14382d] px-3 text-center font-inter text-sm font-bold leading-4 text-[#14382d] no-underline hover:text-[#14382d] ${FOCUS_RING}`}
            >
              <span className="sr-only">Next: </span>
              {next.name}
              <ChevronRight aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            </a>
          ) : null}
        </div>
      </nav>
    </section>
  );
}

function MenuHeader() {
  return (
    <header className="relative overflow-hidden border-b-[3px] border-[#f95516] bg-[#14382d]">
      <div className="absolute inset-y-0 right-0 w-[62%] sm:w-1/2">
        <Image
          src="/og-image.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 640px) 50vw, 62vw"
          className="object-cover object-[50%_88%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#14382d] via-[#14382d]/45 to-transparent" />
      </div>
      <div className="relative mx-auto flex h-[90px] max-w-2xl items-center gap-3.5 px-4">
        <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#f95516]">
          {/* The logo file has a wide orange margin, so it is enlarged inside the circle. */}
          <Image
            src="/icon-512.png"
            alt=""
            fill
            priority
            sizes="112px"
            className="origin-[53%_50%] scale-[1.55] object-cover"
          />
        </span>
        <div>
          <h1 className="whitespace-nowrap font-playfair text-[28px] font-bold leading-8 text-white">
            Halfway Cafe
          </h1>
          <p className="mt-0.5 font-inter text-[13px] font-medium leading-5 text-[#f0d28c]">
            Sidcup · Since 2003
          </p>
        </div>
      </div>
    </header>
  );
}

function AllergyNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center font-inter text-[13px] leading-[18px] text-[#50645b] ${className}`}>
      <strong className="text-[#17352b]">Allergies?</strong> Please tell our staff before ordering.
      Our kitchen handles common allergens.
    </p>
  );
}

export default async function QrMenuPage() {
  const result = await getQrMenuData();

  if (result.status === "error") {
    return <MenuUnavailable />;
  }

  const categories = orderQrCategories(result.categories);
  const sections = categories.map(buildQrMenuSection);
  const drinks = categories.find((category) => category.slug === "drinks");
  const drinkGroups = drinks ? splitDrinks(drinks).map(buildQrMenuSection) : [];
  // A wide first tile fills the gap that an even three-column grid would leave.
  const wideFirst = sections.length % 3 === 2;

  return (
    <div className="bg-[#f6f0e2] text-[#17352b]">
      <style>{VIEW_STYLES}</style>

      {/* Sections come first so that an open one can hide the categories after it. */}
      {sections.map((section, index) => (
        <Fragment key={section.id}>
          <CategorySection
            section={section}
            groups={section.slug === "drinks" ? drinkGroups : undefined}
            next={sections[index + 1]}
          />
          {section.slug === "drinks"
            ? drinkGroups.map((group) => (
                <CategorySection key={group.id} section={group} parent={section} />
              ))
            : null}
        </Fragment>
      ))}

      <div id="categories" className="qr-home flex min-h-[100svh] flex-col">
        <MenuHeader />
        <div className="mx-auto flex w-full max-w-2xl items-baseline justify-between px-4 pt-2">
          <h2 className="font-playfair text-xl font-bold leading-6">Our Menu</h2>
          <p className="font-inter text-[13px] leading-5 text-[#50645b]">Tap a category</p>
        </div>
        <ul className="mx-auto grid w-full max-w-2xl flex-1 auto-rows-fr grid-cols-3 gap-2 px-3 pt-2 sm:max-h-[860px] sm:gap-3">
          {sections.map((section, index) => (
            <CategoryTile key={section.id} section={section} wide={wideFirst && index === 0} />
          ))}
        </ul>
        <AllergyNote className="mx-auto max-w-2xl px-4 py-3" />
      </div>
    </div>
  );
}
