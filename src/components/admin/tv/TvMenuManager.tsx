"use client";

import { LayoutPanelLeft, Maximize2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { saveTvConfigs } from "@/app/admin/tv-menu/actions";
import type { QrMenuCategory } from "@/lib/qr-menu-data";
import { buildTvBoard, getBoardItemIds } from "@/lib/tv/tv-board";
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
import TvContentPanel from "./TvContentPanel";
import TvDesignPanel from "./TvDesignPanel";
import TvMediaPanel from "./TvMediaPanel";
import TvPreview, { TvPreviewDialog, TvWallDialog } from "./TvPreview";

const TABS = ["Content", "Media", "Design"] as const;
const PREVIEWS = [
  { kind: "wall", label: "See all three TVs together", Icon: LayoutPanelLeft },
  { kind: "tv", label: "Enlarge the preview", Icon: Maximize2 },
] as const;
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
  initialConfigs,
  logoSrc,
  photos: initialPhotos,
}: {
  categories: QrMenuCategory[];
  fontClassName: string;
  initialConfigs: TvConfigs;
  logoSrc: string;
  photos: TvPhotos;
}) {
  const [saved, setSaved] = useState(initialConfigs);
  const [drafts, setDrafts] = useState(initialConfigs);
  const [photos, setPhotos] = useState(initialPhotos);
  const [screen, setScreen] = useState<TvScreenId>("1");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Content");
  const [dialog, setDialog] = useState<"tv" | "wall" | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const boards = useMemo(
    () =>
      TV_SCREEN_IDS.map((id) => ({
        id,
        board: buildTvBoard(id, categories, photos, drafts[id]),
      })),
    [categories, photos, drafts],
  );
  const board = boards.find((entry) => entry.id === screen)?.board ?? null;
  const config = drafts[screen];
  const dirty = JSON.stringify(drafts) !== JSON.stringify(saved);

  const shownIds = new Set(boards.flatMap((entry) => getBoardItemIds(entry.board)));
  const products = categories.flatMap((category) => category.products);
  const missing = products.filter((product) => !shownIds.has(product.id));
  const problem = boards.flatMap((entry) => {
    if (!entry.board) return [`TV ${entry.id} is empty.`];
    const names = entry.board.omitted.map((category) => category.name).join(", ");
    return names ? [`TV ${entry.id} has no room for ${names}. Try smaller text or photos, other columns, or fewer products.`] : [];
  })[0];

  useLeaveWarning(dirty);

  function update(changes: Partial<TvConfig>) {
    setDrafts((current) => ({ ...current, [screen]: { ...current[screen], ...changes } }));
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
      const result = await saveTvConfigs(drafts);
      if (result.ok) {
        setSaved(result.configs);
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

  const stage = { board, config, fontClassName, logoSrc };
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
                onClick={() => setScreen(entry.id)}
                className={`min-h-11 flex-1 rounded-lg border text-sm font-semibold ${
                  entry.id === screen
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-800"
                }`}
              >
                TV {entry.id}{" "}
                <span className="block text-xs font-normal">
                  {TV_SCREENS[entry.id].inches} inch · {getBoardItemIds(entry.board).length} items
                </span>
              </button>
            ))}
            {PREVIEWS.map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                onClick={() => setDialog(kind)}
                aria-label={label}
                title={label}
                className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-800"
              >
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-lg shadow-md xl:max-w-none">
            <TvPreview key={screen} {...stage} />
          </div>
        </div>

        <div className="min-w-0 xl:order-1">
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
                className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${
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
              mediaUrls={photos.media}
              onUploaded={addImage}
              update={update}
            />
          ) : (
            <TvDesignPanel
              config={config}
              onReset={() => update(resetTvDesign(config, screen))}
              update={update}
            />
          )}
        </div>
      </div>

      <div className="sticky bottom-0 z-30 -mx-4 -mb-6 mt-6 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-neutral-200 bg-white px-4 py-3 md:-mx-8 md:-mb-8 md:px-8">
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

      {dialog === "tv" ? <TvPreviewDialog {...stage} onClose={() => setDialog(null)} /> : null}
      {dialog === "wall" ? (
        <TvWallDialog
          screens={boards.map((entry) => ({
            id: entry.id,
            inches: TV_SCREENS[entry.id].inches,
            preview: { ...stage, board: entry.board, config: drafts[entry.id] },
          }))}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
