"use client";

import { useEffect, useMemo, useState } from "react";

import TvDebug from "@/components/tv/TvDebug";
import TvPlayer from "@/components/tv/TvPlayer";
import { buildTvBoard } from "@/lib/tv/tv-board";
import { getTvCanvaView, type TvCanvaView } from "@/lib/tv/tv-canva";
import { defaultTvConfig, type TvScreenId } from "@/lib/tv/tv-config";
import {
  createTvSync,
  shouldReloadForVersion,
  type TvState,
  type TvSyncSnapshot,
} from "@/lib/tv/tv-sync";
import { getTvTheme } from "@/lib/tv/tv-theme";
import styles from "./TvClient.module.css";

const REQUEST_TIMEOUT_MS = 10_000;
/** Slower answers say too little about the time for TV 2 and TV 3 to take turns by. */
const CLOCK_MAX_ROUND_TRIP_MS = 3_000;
const CLOCK_TOLERANCE_MS = 1_000;
const RELOAD_KEY = "halfway_tv_reloaded_for";

/** One array, so the player does not see a new list on every render. */
const NO_PROMOTIONS: TvState["promotions"] = [];

const canvaOf = (state: TvState | null) =>
  state && getTvCanvaView(state.config, state.photos);

async function fetchFresh(url: string) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const sentAt = Date.now();
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    const roundTrip = Date.now() - sentAt;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return {
      text: await response.text(),
      roundTrip,
      // The header has whole seconds, so half a second is the best guess for the rest.
      clockOffset:
        Date.parse(response.headers.get("date") ?? "") + 500 - (sentAt + roundTrip / 2),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function reloadForVersion(loadedVersion: string, liveVersion: string) {
  try {
    const attempted = sessionStorage.getItem(RELOAD_KEY);
    if (!shouldReloadForVersion(loadedVersion, liveVersion, attempted)) return;

    // Never leave a working screen for a page that cannot load.
    await fetchFresh(window.location.pathname);
    sessionStorage.setItem(RELOAD_KEY, liveVersion);
    window.location.reload();
  } catch {
    // Still showing a valid menu; the next poll tries again.
  }
}

export default function TvClient({
  initialState,
  logoSrc,
  screen,
  serverTime,
}: {
  initialState: TvState | null;
  logoSrc: string;
  screen: TvScreenId;
  /** When the server made this page, to correct a TV whose clock is wrong. */
  serverTime: number;
}) {
  const [{ state, connectionLost, canva }, setSnapshot] = useState<
    TvSyncSnapshot & { canva: TvCanvaView | null }
  >({
    state: initialState,
    connectionLost: false,
    canva: canvaOf(initialState),
  });

  const [clock, setClock] = useState({ offset: 0, exact: false });

  useEffect(() => {
    // Rough, as loading the page took time, but enough for start and end dates.
    setClock({ offset: serverTime - Date.now(), exact: false });
    const correctClock = (offset: number, roundTrip: number) => {
      if (!Number.isFinite(offset) || roundTrip > CLOCK_MAX_ROUND_TRIP_MS) return;
      // Network delay moves this a little on every poll, which is not worth following.
      setClock((current) =>
        current.exact && Math.abs(offset - current.offset) <= CLOCK_TOLERANCE_MS
          ? current
          : { offset, exact: true },
      );
    };

    let loadedVersion = initialState?.version ?? "";
    const sync = createTvSync({
      initial: initialState,
      load: async () => {
        const response = await fetchFresh(`/api/tv/state?screen=${screen}`);
        correctClock(response.clockOffset, response.roundTrip);
        return JSON.parse(response.text);
      },
      // Live prices expire in a long outage; the Canva picture has none to verify.
      onSnapshot: (next) =>
        setSnapshot((current) => ({
          ...next,
          canva: next.state ? canvaOf(next.state) : current.canva,
        })),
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
  }, [initialState, screen, serverTime]);

  const config = state?.config ?? defaultTvConfig(screen);
  // Without the exact time this TV cannot know its turn, so it keeps the menu.
  const waitForClock = Boolean(state?.turns) && !clock.exact;
  const board = useMemo(
    () => (state ? buildTvBoard(screen, state.categories, state.photos, state.config) : null),
    [screen, state],
  );

  return (
    <main className={styles.screen} style={{ background: getTvTheme(config).background }}>
      <TvPlayer
        backdropSrc={(config.backdrop && state?.photos.backdrops?.[config.backdrop.publicId]) ?? null}
        board={board}
        canva={canva}
        clockOffset={clock.offset}
        promotions={(!waitForClock && state?.promotions) || NO_PROMOTIONS}
        turns={state?.turns}
        config={config}
        connectionLost={connectionLost}
        logoSrc={logoSrc}
      />
      <TvDebug />
    </main>
  );
}
