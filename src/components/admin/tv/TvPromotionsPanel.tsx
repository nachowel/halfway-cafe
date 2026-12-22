"use client";

import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import type { QrMenuCategory } from "@/lib/qr-menu-data";
import type { TvConfig, TvConfigs, TvDisplayMode, TvScreenId } from "@/lib/tv/tv-config";
import type { TvImage, TvMediaUrl, TvPhotos } from "@/lib/tv/tv-media";
import {
  TV_PROMOTION_HEADLINES,
  TV_PROMOTION_SCREENS,
  buildPromotionView,
  canAlternate,
  cafeTime,
  createTvPromotion,
  getPromotionStatus,
  type TvPromotion,
} from "@/lib/tv/tv-promotions";
import { BUTTON, Choice, ICON_BUTTON, Panel, Seconds, Toggle } from "./controls";
import TvPromotionEditor from "./TvPromotionEditor";

const MODES: { value: TvDisplayMode; label: string }[] = [
  { value: "menu", label: "Menu only" },
  { value: "both", label: "Menu + slideshow" },
  { value: "slideshow", label: "Slideshow only" },
];
const MENU_SECONDS = [10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600, 900];

export default function TvPromotionsPanel({
  alternate,
  categories,
  configs,
  editingId,
  itemCounts,
  onAlternate,
  onChange,
  onEdit,
  onUploaded,
  photos,
  promotions,
  updateScreen,
}: {
  alternate: boolean;
  categories: QrMenuCategory[];
  configs: TvConfigs;
  editingId: string | null;
  /** Menu products on each TV. */
  itemCounts: Record<TvScreenId, number>;
  onAlternate: (alternate: boolean) => void;
  onChange: (change: (promotions: TvPromotion[]) => TvPromotion[]) => void;
  onEdit: (id: string | null) => void;
  onUploaded: (image: TvImage, url: TvMediaUrl) => void;
  photos: TvPhotos;
  promotions: TvPromotion[];
  updateScreen: (screen: TvScreenId, changes: Partial<TvConfig>) => void;
}) {
  const [now, setNow] = useState(() => cafeTime(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setNow(cafeTime(Date.now())), 15_000);
    return () => clearInterval(id);
  }, []);

  const products = categories.flatMap((category) => category.products);
  const updateOne = (id: string, changes: Partial<TvPromotion>) =>
    onChange((all) => all.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)));

  const editing = promotions.find(({ id }) => id === editingId);
  if (editing) {
    return (
      <TvPromotionEditor
        key={editing.id}
        categories={categories}
        promotion={editing}
        update={(changes) => updateOne(editing.id, changes)}
        onDone={() => onEdit(null)}
        onRemove={() => {
          onChange((all) => all.filter(({ id }) => id !== editing.id));
          onEdit(null);
        }}
        onUploaded={onUploaded}
      />
    );
  }

  const list = promotions.map((promotion) => {
    const view = buildPromotionView(promotion, products, photos, false);
    return { promotion, view, status: getPromotionStatus(promotion, view !== null, now) };
  });

  function move(index: number, offset: -1 | 1) {
    onChange((all) => {
      const next = [...all];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }

  function screenNote(screen: "2" | "3") {
    const { displayMode } = configs[screen];
    const live = list.filter(
      ({ promotion, status }) => status.live && promotion.screens.includes(screen),
    ).length;
    if (displayMode === "menu") return live > 0 ? "Its promotions wait until you choose a slideshow." : "";
    if (live === 0) return "No promotion is on for this TV now, so it shows the menu.";
    return displayMode === "slideshow"
      ? `Its ${itemCounts[screen]} menu products are not on any TV while the slideshow plays.`
      : "";
  }

  return (
    <div className="space-y-4">
      <Panel
        title="What each TV shows"
        hint="TV 1 always shows the menu. TV 2 and TV 3 can also show promotions."
      >
        <div className="space-y-5">
          {TV_PROMOTION_SCREENS.map((screen) => {
            const note = screenNote(screen);
            return (
              <div key={screen}>
                <Choice
                  legend={`TV ${screen}`}
                  name={`tv-mode-${screen}`}
                  options={MODES}
                  value={configs[screen].displayMode}
                  onChange={(displayMode) => updateScreen(screen, { displayMode })}
                />
                {configs[screen].displayMode === "both" ? (
                  <div className="mt-3">
                    <Seconds
                      label={`Menu time on TV ${screen}, between promotions`}
                      options={MENU_SECONDS}
                      value={configs[screen].menuSeconds}
                      onChange={(menuSeconds) => updateScreen(screen, { menuSeconds })}
                    />
                  </div>
                ) : null}
                {note ? <p className="mt-2 text-xs text-neutral-700">{note}</p> : null}
              </div>
            );
          })}
          <div className="border-t border-neutral-100 pt-3">
            <Toggle
              label="Alternate Promotions"
              hint="TV 2 and TV 3 take turns. While one shows a promotion, the other shows the menu."
              checked={alternate}
              onChange={onAlternate}
            />
            {alternate ? (
              <p className="text-xs text-neutral-700">
                {canAlternate(configs)
                  ? "Both TVs use the longer of the two menu times, or more if the other TV needs it for its turn."
                  : "This works when both TVs are set to Menu + slideshow. Until then each TV follows its own choice."}
              </p>
            ) : null}
          </div>
        </div>
      </Panel>

      <Panel title="Promotions" hint="They play in this order, one after each turn of the menu.">
        <button
          type="button"
          className={`${BUTTON} mb-3 w-full border-transparent bg-neutral-900 text-white`}
          onClick={() => {
            const promotion = createTvPromotion(crypto.randomUUID());
            onChange((all) => [...all, promotion]);
            onEdit(promotion.id);
          }}
        >
          <Plus size={18} aria-hidden="true" /> New promotion
        </button>
        {list.length === 0 ? (
          <p className="text-sm text-neutral-700">No promotions yet.</p>
        ) : (
          <ul className="space-y-3">
            {list.map(({ promotion, view, status }, index) => {
              const name = view?.title ?? "Untitled promotion";
              return (
                <li key={promotion.id} className="rounded-lg border border-neutral-200 p-3">
                  <div className="flex items-center gap-3">
                    {view?.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={view.photo}
                        alt=""
                        className="h-14 w-20 shrink-0 rounded-md bg-neutral-100 object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-neutral-900">{name}</p>
                      <p className="text-xs text-neutral-600">
                        <span className={status.live ? "font-semibold text-green-800" : "font-semibold"}>
                          {status.text}
                        </span>{" "}
                        · {TV_PROMOTION_HEADLINES[promotion.template]}
                        {promotion.screens.length > 0
                          ? ` · TV ${promotion.screens.join(" and ")}`
                          : ""}{" "}
                        · {promotion.seconds}s
                      </p>
                    </div>
                  </div>
                  <Toggle
                    label="Active"
                    name={`${name} is active`}
                    checked={promotion.active}
                    onChange={(active) => updateOne(promotion.id, { active })}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={`${BUTTON} flex-1`}
                      aria-label={`Edit ${name}`}
                      onClick={() => onEdit(promotion.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={ICON_BUTTON}
                      disabled={index === 0}
                      aria-label={`Move ${name} up`}
                      onClick={() => move(index, -1)}
                    >
                      <ChevronUp size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={ICON_BUTTON}
                      disabled={index === list.length - 1}
                      aria-label={`Move ${name} down`}
                      onClick={() => move(index, 1)}
                    >
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
