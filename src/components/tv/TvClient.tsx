"use client";

import { useEffect, useMemo, useState } from "react";

import TvPlayer from "@/components/tv/TvPlayer";
import { buildTvBoard } from "@/lib/tv/tv-board";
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
const CLOCK_TOLERANCE_MS = 30_000;
const RELOAD_KEY = "halfway_tv_reloaded_for";

/** One array, so the player does not see a new list on every render. */
const NO_PROMOTIONS: TvState["promotions"] = [];

async function fetchFresh(url: string) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return {
      text: await response.text(),
      serverTime: Date.parse(response.headers.get("date") ?? ""),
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
  const [{ state, connectionLost }, setSnapshot] = useState<TvSyncSnapshot>({
    state: initialState,
    connectionLost: false,
  });

  const [clockOffset, setClockOffset] = useState(0);

  useEffect(() => {
    const correctClock = (time: number) => {
      if (!Number.isFinite(time)) return;
      const offset = time - Date.now();
      // Network delay moves this a little on every poll; only a wrong clock matters.
      setClockOffset((current) => (Math.abs(offset - current) > CLOCK_TOLERANCE_MS ? offset : current));
    };
    correctClock(serverTime);

    let loadedVersion = initialState?.version ?? "";
    const sync = createTvSync({
      initial: initialState,
      load: async () => {
        const response = await fetchFresh(`/api/tv/state?screen=${screen}`);
        correctClock(response.serverTime);
        return JSON.parse(response.text);
      },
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
  }, [initialState, screen, serverTime]);

  const config = state?.config ?? defaultTvConfig(screen);
  const board = useMemo(
    () => (state ? buildTvBoard(screen, state.categories, state.photos, state.config) : null),
    [screen, state],
  );

  return (
    <main className={styles.screen} style={{ background: getTvTheme(config).background }}>
      <TvPlayer
        board={board}
        clockOffset={clockOffset}
        promotions={state?.promotions ?? NO_PROMOTIONS}
        config={config}
        connectionLost={connectionLost}
        logoSrc={logoSrc}
      />
    </main>
  );
}
