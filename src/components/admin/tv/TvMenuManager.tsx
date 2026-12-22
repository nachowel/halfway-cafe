"use client";

import { Maximize2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { saveTvConfig } from "@/app/admin/tv-menu/actions";
import type { QrMenuCategory } from "@/lib/qr-menu-data";
import { buildTvBoard } from "@/lib/tv/tv-board";
import type { TvConfig } from "@/lib/tv/tv-config";
import TvContentPanel from "./TvContentPanel";
import TvDesignPanel from "./TvDesignPanel";
import TvPreview, { TvPreviewDialog } from "./TvPreview";

const TABS = ["Content", "Design"] as const;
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
  initialConfig,
  logoSrc,
  photos,
}: {
  categories: QrMenuCategory[];
  fontClassName: string;
  initialConfig: TvConfig;
  logoSrc: string;
  photos: Record<string, string[]>;
}) {
  const [saved, setSaved] = useState(initialConfig);
  const [draft, setDraft] = useState(initialConfig);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Content");
  const [enlarged, setEnlarged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const board = useMemo(
    () => buildTvBoard(categories, photos, draft),
    [categories, photos, draft],
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const problem = !board
    ? "Choose at least one product to show."
    : board.omitted.length > 0
      ? `Not enough room for ${board.omitted.map((entry) => entry.name).join(", ")}. Remove a category or hide some products.`
      : "";

  useLeaveWarning(dirty);

  function update(changes: Partial<TvConfig>) {
    setDraft((current) => ({ ...current, ...changes }));
    setMessage(null);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveTvConfig(draft);
      if (result.ok) {
        setSaved(result.config);
        setMessage({ error: false, text: "Saved. The TV updates within 20 seconds." });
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

  const stage = { board, config: draft, fontClassName, logoSrc };
  const status =
    problem || message?.text || (dirty ? "Unsaved changes. The TV has not changed." : "");

  return (
    <div>
      <h1 className="font-playfair text-2xl font-bold text-neutral-900 md:text-3xl">
        TV Menu Manager
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Choose what the cafe TV shows. The website and QR menu are not affected.
      </p>

      <div className="mt-4 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] xl:items-start xl:gap-6">
        <div className="sticky top-16 z-30 -mx-4 mb-4 bg-[#f5f0e8] px-4 pb-2 pt-1 md:top-0 md:mx-0 md:px-0 md:pt-3 xl:order-2 xl:mb-0">
          <div className="mx-auto max-w-3xl overflow-hidden rounded-lg shadow-md xl:max-w-none">
            <TvPreview {...stage} />
          </div>
          <div className="mx-auto mt-2 flex max-w-3xl items-center gap-3 xl:max-w-none">
            <p className="min-w-0 flex-1 text-xs text-neutral-600">
              The menu stays still. Only the food photos move.
            </p>
            <button
              type="button"
              onClick={() => setEnlarged(true)}
              aria-label="Enlarge the preview"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-800"
            >
              <Maximize2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-w-0 xl:order-1">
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
              categories={categories}
              config={draft}
              update={update}
            />
          ) : null}
          {tab === "Design" ? <TvDesignPanel config={draft} update={update} /> : null}
        </div>
      </div>

      <div className="sticky bottom-0 z-30 -mx-4 -mb-6 mt-6 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-neutral-200 bg-white px-4 py-3 md:-mx-8 md:-mb-8 md:px-8">
        <p
          role="status"
          className={`min-w-0 flex-1 basis-60 text-sm ${problem || message?.error ? "text-red-700" : "text-neutral-700"}`}
        >
          {status}
        </p>
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() => {
            setDraft(saved);
            setMessage(null);
          }}
          className="min-h-11 rounded-lg border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 disabled:opacity-40"
        >
          Discard
        </button>
        <button
          type="button"
          disabled={!dirty || saving || problem !== ""}
          onClick={() => void save()}
          className="min-h-11 rounded-lg bg-[#FF6B35] px-5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save to TV"}
        </button>
      </div>

      {enlarged ? <TvPreviewDialog {...stage} onClose={() => setEnlarged(false)} /> : null}
    </div>
  );
}
