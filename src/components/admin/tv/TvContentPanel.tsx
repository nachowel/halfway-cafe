"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

import type { QrMenuCategory } from "@/lib/qr-menu-data";
import {
  TV_SCREEN_IDS,
  moveKey,
  type TvConfig,
  type TvConfigs,
  type TvScreenId,
} from "@/lib/tv/tv-config";
import { arrangeTvCategories } from "@/lib/tv/tv-board";
import { Panel, Toggle } from "./controls";

function withKey(keys: string[], key: string, present: boolean) {
  const rest = keys.filter((entry) => entry !== key);
  return present ? [...rest, key] : rest;
}

/** An order that matches the website is stored as "no TV order". */
function customOrder(order: string[], websiteOrder: string[]) {
  return order.join("\n") === websiteOrder.join("\n") ? [] : order;
}

function MoveButtons({
  name,
  first,
  last,
  onMove,
}: {
  name: string;
  first: boolean;
  last: boolean;
  onMove: (offset: -1 | 1) => void;
}) {
  const className =
    "flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 disabled:opacity-30";
  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        className={className}
        disabled={first}
        aria-label={`Move ${name} up`}
        onClick={() => onMove(-1)}
      >
        <ChevronUp size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={className}
        disabled={last}
        aria-label={`Move ${name} down`}
        onClick={() => onMove(1)}
      >
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

function VisibilityBox({
  name,
  visible,
  onChange,
}: {
  name: string;
  visible: boolean;
  onChange: (visible: boolean) => void;
}) {
  return (
    <label className="flex h-11 w-9 shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        className="h-5 w-5 accent-[#FF6B35]"
        checked={visible}
        aria-label={`Show ${name} on the TV`}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export default function TvContentPanel({
  categories,
  configs,
  screen,
  toggleCategory,
  update,
}: {
  categories: QrMenuCategory[];
  configs: TvConfigs;
  screen: TvScreenId;
  toggleCategory: (slug: string, visible: boolean) => void;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const config = configs[screen];
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const arranged = arrangeTvCategories(categories, config);
  const chosen = arranged
    .map((category) => category.slug)
    .filter((slug) => config.categorySlugs.includes(slug));

  function moveItem(category: QrMenuCategory, id: string, offset: -1 | 1) {
    const ids = category.products.map((product) => product.id);
    const website = categories.find((entry) => entry.slug === category.slug);
    const order = customOrder(
      moveKey(ids, id, offset),
      website?.products.map((product) => product.id) ?? [],
    );
    // Other categories keep their order; an untouched one keeps following the website.
    update({ itemOrder: [...config.itemOrder.filter((entry) => !ids.includes(entry)), ...order] });
  }

  return (
    <div className="space-y-4">
      <Panel
        title="Categories and products"
        hint="Tick a category to show it on this TV. It moves here from any other TV. Names and prices always come from the live menu."
      >
        <ul className="space-y-2">
          {arranged.map((category, index) => {
            const visible = config.categorySlugs.includes(category.slug);
            const open = visible && openSlug === category.slug;
            const otherTv = TV_SCREEN_IDS.find((id) =>
              configs[id].categorySlugs.includes(category.slug),
            );
            const shown = category.products.filter(
              (product) => !config.hiddenItemIds.includes(product.id),
            ).length;

            return (
              <li key={category.slug} className="rounded-lg border border-neutral-200">
                <div className="flex items-center gap-1 p-1.5">
                  <VisibilityBox
                    name={category.name}
                    visible={visible}
                    onChange={(next) => toggleCategory(category.slug, next)}
                  />
                  <button
                    type="button"
                    aria-expanded={open}
                    disabled={!visible}
                    onClick={() => setOpenSlug(open ? null : category.slug)}
                    className="min-h-11 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`block truncate text-sm font-semibold ${
                        visible ? "text-neutral-900" : "text-neutral-500"
                      }`}
                    >
                      {category.name}
                    </span>
                    <span className="block text-xs text-neutral-600">
                      {visible ? (
                        <>
                          {shown} of {category.products.length} products ·{" "}
                          <span className="underline">{open ? "Close" : "Edit"}</span>
                        </>
                      ) : otherTv ? (
                        `On TV ${otherTv}`
                      ) : (
                        "Not on any TV"
                      )}
                    </span>
                  </button>
                  {visible ? (
                    <MoveButtons
                      name={category.name}
                      first={index === 0}
                      last={index === chosen.length - 1}
                      onMove={(offset) => update({ categorySlugs: moveKey(chosen, category.slug, offset) })}
                    />
                  ) : null}
                </div>

                {open ? (
                  <ul className="border-t border-neutral-200 bg-neutral-50 px-1.5 py-1">
                    {category.products.map((product, position) => {
                      const itemVisible = !config.hiddenItemIds.includes(product.id);
                      return (
                        <li key={product.id} className="flex items-center gap-1 py-1">
                          <VisibilityBox
                            name={product.name}
                            visible={itemVisible}
                            onChange={(next) =>
                              update({
                                hiddenItemIds: withKey(config.hiddenItemIds, product.id, !next),
                              })
                            }
                          />
                          <span
                            className={`min-w-0 flex-1 text-sm ${
                              itemVisible ? "text-neutral-800" : "text-neutral-500 line-through"
                            }`}
                          >
                            {product.name}
                          </span>
                          <MoveButtons
                            name={product.name}
                            first={position === 0}
                            last={position === category.products.length - 1}
                            onMove={(offset) => moveItem(category, product.id, offset)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
        {config.itemOrder.length > 0 ? (
          <button
            type="button"
            className="mt-3 min-h-11 text-sm font-medium text-neutral-700 underline"
            onClick={() => update({ itemOrder: [] })}
          >
            Use the website product order again
          </button>
        ) : null}
      </Panel>

      <Panel title="What to show">
        <div className="divide-y divide-neutral-100">
          <Toggle
            label="Product descriptions"
            hint="Turning these off leaves more room for products."
            checked={config.showDescriptions}
            onChange={(showDescriptions) => update({ showDescriptions })}
          />
          <Toggle
            label="Photo cards"
            hint="Shows the set breakfasts, or the first 7 products of the first category, with photos."
            checked={config.showPhotoCards}
            onChange={(showPhotoCards) => update({ showPhotoCards })}
          />
          {config.categorySlugs.includes("drinks") ? (
            <Toggle
              label="Separate hot and cold drinks"
              hint="Sorted by product name. The website keeps one Drinks category."
              checked={config.splitDrinks}
              onChange={(splitDrinks) => update({ splitDrinks })}
            />
          ) : null}
          <Toggle
            label="Logo"
            checked={config.showLogo}
            onChange={(showLogo) => update({ showLogo })}
          />
        </div>
      </Panel>
    </div>
  );
}
