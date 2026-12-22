import type { QrMenuCategory } from "../qr-menu-data.ts";
import type { TvConfig } from "./tv-config.ts";
import type { TvPhotos } from "./tv-media.ts";
import type { TvPromotionView } from "./tv-promotions.ts";
import type { TvTurns } from "./tv-show.ts";

export const TV_POLL_MS = 20_000;
export const TV_RETRY_MS = 10_000;
export const TV_MAX_STALE_MS = 60 * 60 * 1000;
/** One missed poll is normal; show the notice from the second. */
const FAILURES_BEFORE_NOTICE = 2;

export interface TvState {
  status: "ready";
  version: string;
  config: TvConfig;
  categories: QrMenuCategory[];
  photos: TvPhotos;
  /** Empty while this TV shows the menu only. */
  promotions: TvPromotionView[];
  /** Set while TV 2 and TV 3 take turns. */
  turns: TvTurns | null;
}

export interface TvSyncSnapshot {
  /** Null until verified data arrives, and again once it is too old to trust. */
  state: TvState | null;
  connectionLost: boolean;
}

/** Rejects error bodies and anything a captive portal or proxy might return. */
export function isTvState(value: unknown): value is TvState {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Partial<TvState>;
  return (
    input.status === "ready" &&
    typeof input.version === "string" &&
    typeof input.config === "object" &&
    input.config !== null &&
    Array.isArray(input.categories) &&
    Array.isArray(input.promotions) &&
    typeof input.photos?.products === "object" &&
    typeof input.photos.media === "object"
  );
}

interface TvSyncOptions {
  initial: TvState | null;
  load: () => Promise<unknown>;
  onSnapshot: (snapshot: TvSyncSnapshot) => void;
  onVersion?: (version: string) => void;
  now?: () => number;
  schedule?: (callback: () => void, delayMs: number) => () => void;
}

/**
 * Polls the TV state with a single timer and keeps the last verified menu
 * through outages. Identical data is not re-emitted, so page timers survive.
 */
export function createTvSync({
  initial,
  load,
  onSnapshot,
  onVersion,
  now = () => Date.now(),
  schedule = (callback, delayMs) => {
    const id = setTimeout(callback, delayMs);
    return () => clearTimeout(id);
  },
}: TvSyncOptions) {
  let snapshot: TvSyncSnapshot = { state: initial, connectionLost: false };
  let verified = initial;
  let fingerprint = JSON.stringify(initial);
  let verifiedAt = now();
  let failures = 0;
  let loading = false;
  let stopped = false;
  let cancelTimer = () => {};

  function emit(next: TvSyncSnapshot) {
    if (next.state === snapshot.state && next.connectionLost === snapshot.connectionLost) return;
    snapshot = next;
    onSnapshot(next);
  }

  async function refresh() {
    if (stopped || loading) return;
    loading = true;
    cancelTimer();

    let result: unknown = null;
    try {
      result = await load();
    } catch {
      // Handled below as a failed poll.
    }
    loading = false;
    if (stopped) return;

    if (isTvState(result)) {
      failures = 0;
      verifiedAt = now();
      const nextFingerprint = JSON.stringify(result);
      if (nextFingerprint !== fingerprint) {
        fingerprint = nextFingerprint;
        verified = result;
      }
      emit({ state: verified, connectionLost: false });
      onVersion?.(result.version);
    } else {
      failures += 1;
      emit({
        state: now() - verifiedAt >= TV_MAX_STALE_MS ? null : snapshot.state,
        connectionLost: failures >= FAILURES_BEFORE_NOTICE,
      });
    }
    cancelTimer = schedule(refresh, failures > 0 ? TV_RETRY_MS : TV_POLL_MS);
  }

  return {
    start() {
      if (initial) cancelTimer = schedule(refresh, TV_POLL_MS);
      else void refresh();
    },
    /** For browser "online" and visibility events. */
    refresh,
    stop() {
      stopped = true;
      cancelTimer();
    },
  };
}

/**
 * Allows one reload per newly seen version, so a stale edge copy cannot start
 * a reload loop.
 */
export function shouldReloadForVersion(
  loadedVersion: string,
  liveVersion: string,
  lastAttemptedVersion: string | null,
) {
  return (
    loadedVersion !== "" &&
    liveVersion !== "" &&
    liveVersion !== loadedVersion &&
    liveVersion !== lastAttemptedVersion
  );
}
