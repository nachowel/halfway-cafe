"use client";

import { useEffect, useMemo, useState } from "react";

import TvStage from "@/components/tv/TvStage";
import { buildTvMenuPages } from "@/lib/tv/tv-menu-pages";
import {
  createTvSync,
  shouldReloadForVersion,
  type TvState,
  type TvSyncSnapshot,
} from "@/lib/tv/tv-sync";

const REQUEST_TIMEOUT_MS = 10_000;
const RELOAD_KEY = "halfway_tv_reloaded_for";

async function fetchFresh(url: string) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeoutId);
  }
}

async function reloadForVersion(loadedVersion: string, liveVersion: string) {
  try {
    const attempted = sessionStorage.getItem(RELOAD_KEY);
    if (!shouldReloadForVersion(loadedVersion, liveVersion, attempted)) return;

    // Never leave a working screen for a page that cannot load.
    await fetchFresh("/tv");
    sessionStorage.setItem(RELOAD_KEY, liveVersion);
    window.location.reload();
  } catch {
    // Still showing a valid menu; the next poll tries again.
  }
}

export default function TvClient({
  initialState,
  logoSrc,
}: {
  initialState: TvState | null;
  logoSrc: string;
}) {
  const [{ state, connectionLost }, setSnapshot] = useState<TvSyncSnapshot>({
    state: initialState,
    connectionLost: false,
  });
  const [pageIndex, setPageIndex] = useState(0);

  useEffect(() => {
    let loadedVersion = initialState?.version ?? "";
    const sync = createTvSync({
      initial: initialState,
      load: async () => JSON.parse(await fetchFresh("/api/tv/state")),
      onSnapshot: setSnapshot,
      onVersion: (version) => {
        // A page that started without data adopts the first version it sees.
        loadedVersion ||= version;
        void reloadForVersion(loadedVersion, version);
      },
    });
    const refresh = () => void sync.refresh();

    sync.start();
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      sync.stop();
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initialState]);

  const pages = useMemo(
    () => (state ? buildTvMenuPages(state.categories, state.config) : []),
    [state],
  );
  const pageCount = pages.length;
  const pageSeconds = state?.config.menuPageSeconds ?? 0;
  const activeIndex = pageCount > 0 ? pageIndex % pageCount : 0;

  // Depends on counts, not content, so a price update never restarts the page.
  useEffect(() => {
    if (pageCount < 2) return;
    const id = setTimeout(
      () => setPageIndex((activeIndex + 1) % pageCount),
      pageSeconds * 1000,
    );
    return () => clearTimeout(id);
  }, [activeIndex, pageCount, pageSeconds]);

  return (
    <TvStage
      connectionLost={connectionLost}
      logoSrc={logoSrc}
      page={pages[activeIndex] ?? null}
      pageCount={pageCount}
      pageIndex={activeIndex}
      showQr={state?.config.showQr ?? true}
    />
  );
}
