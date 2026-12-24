"use client";

import { LayoutPanelLeft, Maximize2 } from "lucide-react";
import { useEffect, useMemo, useState, type ComponentProps } from "react";

import { saveTvSettings } from "@/app/admin/tv-menu/actions";
import TvPlayer from "@/components/tv/TvPlayer";
import TvPromotionStage from "@/components/tv/TvPromotionStage";
import type { QrMenuCategory } from "@/lib/qr-menu-data";
import { buildTvBoard, getBoardItemIds } from "@/lib/tv/tv-board";
import { getTvCanvaView } from "@/lib/tv/tv-canva";
import {
  TV_SCREENS,
  TV_SCREEN_IDS,
  moveTvCategory,
  resetTvDesign,
  type TvConfig,
  type TvConfigs,
  type TvScreenId,
} from "@/lib/tv/tv-config";
import { assignTvMedia, type TvMedia, type TvMediaUrl, type TvPhotos } from "@/lib/tv/tv-media";
import {
  buildPromotionView,
  getScreenPromotions,
  getTvTurns,
  type TvPromotion,
} from "@/lib/tv/tv-promotions";
import { checkTvRoom } from "@/lib/tv/tv-room";
import TvCanvaPanel from "./TvCanvaPanel";
import TvContentPanel from "./TvContentPanel";
import TvDesignPanel from "./TvDesignPanel";
import TvMediaPanel from "./TvMediaPanel";
import TvPromotionsPanel from "./TvPromotionsPanel";
import TvPreview, { TvPreviewDialog, TvWallDialog } from "./TvPreview";

const TABS = ["Content", "Media", "Design", "Promotions"] as const;
const PREVIEWS = [
  { kind: "wall", label: "See all three TVs together", Icon: LayoutPanelLeft },
  { kind: "tv", label: "Enlarge the preview", Icon: Maximize2 },
] as const;
const NO_PROMOTIONS: ComponentProps<typeof TvPlayer>["promotions"] = [];
const PREVIEW_DELAY_MS = 10_000;
const LEAVE_WARNING = "You have unsaved TV changes. Leave without saving?";

/** Warns before a reload, a closed tab or an admin link loses the draft. */
function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link && !window.confirm(LEAVE_WARNING)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    // Capture on window runs before Next.js handles the link.
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [active]);
}

export default function TvMenuManager({
  categories,
  fontClassName,
  initialAlternate,
  initialConfigs,
  initialPromotions,
  logoSrc,
  photos: initialPhotos,
  promotionPhotos: initialPromotionPhotos,
}: {
  categories: QrMenuCategory[];
  fontClassName: string;
  initialAlternate: boolean;
  initialConfigs: TvConfigs;
  initialPromotions: TvPromotion[];
  logoSrc: string;
  photos: TvPhotos;
  promotionPhotos: TvPhotos;
}) {
  const [saved, setSaved] = useState(initialConfigs);
  const [drafts, setDrafts] = useState(initialConfigs);
  const [savedPromotions, setSavedPromotions] = useState(initialPromotions);
  const [promotions, setPromotions] = useState(initialPromotions);
  const [savedAlternate, setSavedAlternate] = useState(initialAlternate);
  const [alternate, setAlternate] = useState(initialAlternate);
  const [promotionPhotos, setPromotionPhotos] = useState(initialPromotionPhotos);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [screen, setScreen] = useState<TvScreenId>("1");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Content");
  const [dialog, setDialog] = useState<"tv" | "wall" | null>(null);
  const [dialogOpenedAt, setDialogOpenedAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const boards = useMemo(
    () =>
      TV_SCREEN_IDS.map((id) => ({
        id,
        board: buildTvBoard(id, categories, photos, drafts[id]),
        canva: getTvCanvaView(drafts[id], photos),
      })),
    [categories, photos, drafts],
  );
  const { board = null, canva = null } = boards.find((entry) => entry.id === screen) ?? {};
  const config = drafts[screen];
  const dirty =
    JSON.stringify([drafts, promotions, alternate]) !==
    JSON.stringify([saved, savedPromotions, savedAlternate]);

  const shownIds = new Set(
    boards.flatMap((entry) => (entry.canva ? [] : getBoardItemIds(entry.board))),
  );
  const products = categories.flatMap((category) => category.products);
  const missing = products.filter((product) => !shownIds.has(product.id));
  const canvaTvs = boards.filter((entry) => entry.canva).map(({ id }) => `TV ${id}`);
  const canvaNames = `${canvaTvs.join(" and ")} ${canvaTvs.length > 1 ? "show" : "shows"}`;
  /** Categories that only the live menu of a TV with a Canva menu would show. */
  const uncovered = canvaTvs.length > 0
    ? categories.filter(
        (category) =>
          category.products.length > 0 && category.products.every(({ id }) => !shownIds.has(id)),
      )
    : [];
  const { problem, warning } = checkTvRoom(
    boards.map(({ id, board }) => ({ id, board, boardMode: drafts[id].boardMode })),
  );

  useLeaveWarning(dirty);

  const slides = useMemo(
    () =>
      Object.fromEntries(
        TV_SCREEN_IDS.map((id) => [
          id,
          getScreenPromotions(id, promotions, categories, promotionPhotos, drafts[id].animate),
        ]),
      ),
    [promotions, categories, promotionPhotos, drafts],
  );
  // A preview takes its turns from the moment it opens, starting with some menu.
  const turns = useMemo(
    () =>
      Object.fromEntries(
        TV_SCREEN_IDS.map((id) => [
          id,
          getTvTurns(id, { alternate, promotions }, drafts, dialogOpenedAt + PREVIEW_DELAY_MS),
        ]),
      ),
    [alternate, promotions, drafts, dialogOpenedAt],
  );
  const editing = tab === "Promotions" && promotions.find(({ id }) => id === editingId);
  const editedView = editing
    ? buildPromotionView(
        editing.itemId || editing.title ? editing : { ...editing, title: "Your title" },
        products,
        promotionPhotos,
      )
    : null;

  function updateScreen(id: TvScreenId, changes: Partial<TvConfig>) {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...changes } }));
    setMessage(null);
  }

  const update = (changes: Partial<TvConfig>) => updateScreen(screen, changes);

  function changePromotions(change: (current: TvPromotion[]) => TvPromotion[]) {
    setPromotions(change);
    setMessage(null);
  }

  /** A category lives on one TV, so showing it here takes it off the others. */
  function toggleCategory(slug: string, visible: boolean) {
    const items = categories.find((category) => category.slug === slug)?.products ?? [];
    const ids = items.map((product) => product.id);
    setDrafts((current) => moveTvCategory(current, slug, ids, visible ? screen : null));
    setMessage(null);
  }

  /** `screen` is the TV that was open when the upload began. */
  function addImage(media: TvMedia, url: TvMediaUrl, replacedId: string | null) {
    setPhotos((current) => ({
      ...current,
      media: { ...current.media, [media.publicId]: url },
    }));
    setDrafts((current) => {
      const kept = current[screen].media.filter(({ publicId }) => publicId !== replacedId);
      return { ...current, [screen]: { ...current[screen], media: assignTvMedia(kept, media) } };
    });
    setMessage(null);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveTvSettings({ configs: drafts, alternate, promotions });
      if (result.ok) {
        setSaved(result.configs);
        setSavedPromotions(result.promotions);
        setSavedAlternate(result.alternate);
        // Shows the text as it was stored, unless it was edited again meanwhile.
        setPromotions((current) => (current === promotions ? result.promotions : current));
        setMessage({ error: false, text: "Saved. The TVs update within 20 seconds." });
      } else {
        setMessage({ error: true, text: result.error });
      }
    } catch {
      setMessage({
        error: true,
        text: "Could not save. Check your connection and that you are still signed in. Your changes are still here.",
      });
    } finally {
      setSaving(false);
    }
  }

  const backdropOf = ({ backdrop }: TvConfig) =>
    (backdrop && photos.backdrops?.[backdrop.publicId]) ?? null;
  const stage = { backdropSrc: backdropOf(config), board, canva, config, logoSrc };
  const status =
    problem ?? message?.text ?? (dirty ? "Unsaved changes. The TVs have not changed." : "");

  return (
    <div>
      <h1 className="font-playfair text-2xl font-bold text-neutral-900 md:text-3xl">
        TV Menu Manager
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Choose what each cafe TV shows. The website and QR menu are not affected.
      </p>

      <div className="mt-4 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] xl:items-start xl:gap-6">
        <div className="sticky top-16 z-30 -mx-4 mb-4 bg-[#f5f0e8] px-4 pb-2 pt-1 md:top-0 md:mx-0 md:px-0 md:pt-3 xl:order-2 xl:mb-0">
          <div className="mx-auto mb-2 flex max-w-3xl gap-1.5 xl:max-w-none">
            {boards.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={entry.id === screen}
                onClick={() => {
                  setScreen(entry.id);
                  setEditingId(null);
                }}
                className={`min-h-11 flex-1 rounded-lg border text-sm font-semibold ${
                  entry.id === screen
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-800"
                }`}
              >
                TV {entry.id}{" "}
                <span className="block text-xs font-normal">
                  {TV_SCREENS[entry.id].inches} inch ·{" "}
                  {entry.canva
                    ? "Canva menu"
                    : `${getBoardItemIds(entry.board).length} items`}
                </span>
              </button>
            ))}
            {PREVIEWS.map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setDialogOpenedAt(Date.now());
                  setDialog(kind);
                }}
                aria-label={label}
                title={label}
                className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-800"
              >
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-lg shadow-md xl:max-w-none">
            <TvPreview key={editedView ? "promotion" : screen} fontClassName={fontClassName}>
              {editedView ? (
                <TvPromotionStage promotion={editedView} logoSrc={logoSrc} />
              ) : (
                <TvPlayer {...stage} promotions={NO_PROMOTIONS} />
              )}
            </TvPreview>
          </div>
        </div>

        <div className="min-w-0 xl:order-1">
          <TvCanvaPanel
            key={`canva-${screen}`}
            config={config}
            onUploaded={(slot, image, urls) => {
              setPhotos((current) => ({
                ...current,
                canva: { ...current.canva, [image.publicId]: urls },
              }));
              // The TV that was open when the upload began.
              updateScreen(screen, { [slot]: image });
            }}
            onVideo={(video, url) => {
              setPhotos((current) => ({
                ...current,
                canvaVideos: { ...current.canvaVideos, [video.publicId]: url },
              }));
              updateScreen(screen, { canvaVideo: video });
            }}
            screen={screen}
            shown={canva !== null}
            update={update}
          />

          {uncovered.length > 0 ? (
            <div
              role="note"
              className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-neutral-900"
            >
              <p className="font-semibold">
                {uncovered.some(({ slug }) => slug === "lunch")
                  ? `Lunch is only on a TV if it is in your picture: ${canvaNames} the Canva menu`
                  : `${canvaNames} the Canva menu instead of the live one`}
              </p>
              <p className="mt-2">
                These categories are on no TV unless they are in your picture:{" "}
                {uncovered.map(({ name }) => name).join(", ")}.
                {canvaTvs.length < TV_SCREEN_IDS.length
                  ? " To keep one, move it to a TV with the live menu under Content."
                  : ""}
              </p>
              <p className="mt-2">
                Prices in the picture do not follow the website. Upload a new picture when a price
                changes.
              </p>
            </div>
          ) : null}
          {missing.length > 0 ? (
            <details className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-neutral-900">
              <summary className="cursor-pointer font-semibold">
                {missing.length} of {products.length} products are not on any TV
              </summary>
              <p className="mt-2">{missing.map((product) => product.name).join(", ")}</p>
            </details>
          ) : (
            <p className="mb-4 rounded-xl bg-white p-4 text-sm text-neutral-700 shadow-sm">
              All {products.length} products are on a TV.
            </p>
          )}

          <div className="mb-4 flex gap-1 rounded-xl bg-white p-1 shadow-sm">
            {TABS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
                className={`min-h-11 flex-auto rounded-lg text-sm font-semibold ${
                  tab === name ? "bg-neutral-900 text-white" : "text-neutral-700"
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          {tab === "Content" ? (
            <TvContentPanel
              key={screen}
              categories={categories}
              configs={drafts}
              screen={screen}
              toggleCategory={toggleCategory}
              update={update}
            />
          ) : tab === "Media" ? (
            <TvMediaPanel
              key={screen}
              board={board}
              categories={categories}
              config={config}
              photos={photos}
              onUploaded={addImage}
              update={update}
            />
          ) : tab === "Promotions" ? (
            <TvPromotionsPanel
              alternate={alternate}
              onAlternate={(next) => {
                setAlternate(next);
                setMessage(null);
              }}
              categories={categories}
              configs={drafts}
              editingId={editingId}
              itemCounts={
                Object.fromEntries(
                  boards.map((entry) => [entry.id, getBoardItemIds(entry.board).length]),
                ) as Record<TvScreenId, number>
              }
              onChange={changePromotions}
              onEdit={(id) => {
                setEditingId(id);
                window.scrollTo({ top: 0 });
              }}
              onUploaded={(image, url) =>
                setPromotionPhotos((current) => ({
                  ...current,
                  media: { ...current.media, [image.publicId]: url },
                }))
              }
              photos={promotionPhotos}
              promotions={promotions}
              updateScreen={updateScreen}
            />
          ) : (
            <TvDesignPanel
              backdropSrc={stage.backdropSrc}
              config={config}
              onBackdrop={(image, src) => {
                setPhotos((current) => ({
                  ...current,
                  backdrops: { ...current.backdrops, [image.publicId]: src },
                }));
                // The TV that was open when the upload began.
                updateScreen(screen, { backdrop: image });
              }}
              onReset={() => update(resetTvDesign(config, screen))}
              update={update}
            />
          )}
        </div>
      </div>

      <div className="sticky bottom-0 z-30 -mx-4 -mb-6 mt-6 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-neutral-200 bg-white px-4 py-3 md:-mx-8 md:-mb-8 md:px-8">
        {warning ? (
          <p role="note" className="basis-full text-sm text-amber-800">
            {warning}
          </p>
        ) : null}
        <p
          role="status"
          className={`min-w-0 flex-1 text-sm ${status ? "basis-60" : ""} ${
            problem || message?.error ? "text-red-700" : "text-neutral-700"
          }`}
        >
          {status}
        </p>
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() => {
            setDrafts(saved);
            setPromotions(savedPromotions);
            setAlternate(savedAlternate);
            setMessage(null);
          }}
          className="min-h-11 rounded-lg border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 disabled:opacity-40"
        >
          Discard
        </button>
        <button
          type="button"
          disabled={!dirty || saving || problem !== undefined}
          onClick={() => void save()}
          className="min-h-11 rounded-lg bg-[#FF6B35] px-5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save to TVs"}
        </button>
      </div>

      {dialog === "tv" ? (
        <TvPreviewDialog fontClassName={fontClassName} onClose={() => setDialog(null)}>
          {editedView ? (
            <TvPromotionStage promotion={editedView} logoSrc={logoSrc} />
          ) : (
            <TvPlayer {...stage} promotions={slides[screen]} turns={turns[screen]} />
          )}
        </TvPreviewDialog>
      ) : null}
      {dialog === "wall" ? (
        <TvWallDialog
          screens={boards.map((entry) => ({
            id: entry.id,
            inches: TV_SCREENS[entry.id].inches,
            preview: {
              ...stage,
              backdropSrc: backdropOf(drafts[entry.id]),
              board: entry.board,
              canva: entry.canva,
              config: drafts[entry.id],
              fontClassName,
              promotions: slides[entry.id],
              turns: turns[entry.id],
            },
          }))}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
