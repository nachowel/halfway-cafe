import type { TvDisplayMode } from "./tv-config.ts";

export interface TvShowInput {
  mode: TvDisplayMode;
  menuSeconds: number;
  /** Promotions that may be shown now, in order. */
  promotions: { id: string; seconds: number }[];
}

interface TvShowOptions {
  /** Null is the menu. */
  onShow: (id: string | null) => void;
  /** Loads a promotion out of sight; false when its image cannot be shown. */
  prepare: (id: string) => Promise<boolean>;
  now?: () => number;
  schedule?: (callback: () => void, delayMs: number) => () => void;
}

/** Wait before trying again when no promotion could be loaded. */
export const TV_SHOW_RETRY_MS = 15_000;

/**
 * Decides what TV 2 or TV 3 shows, with a single timer. "both" goes menu,
 * promotion, menu, next promotion. What is on screen stays until the next part
 * is ready, and the menu is always the fallback. Updates that do not affect
 * the current part keep the time it has already been shown.
 */
export function createTvShow({
  onShow,
  prepare,
  now = () => performance.now(),
  schedule = (callback, delayMs) => {
    const id = setTimeout(callback, delayMs);
    return () => clearTimeout(id);
  },
}: TvShowOptions) {
  let input: TvShowInput = { mode: "menu", menuSeconds: 60, promotions: [] };
  let current: string | null = null;
  let startedAt = now();
  /** After a failed attempt the menu stays at least until this time. */
  let retryAt = 0;
  let lastId: string | null = null;
  let lastIndex = -1;
  let preparing = false;
  let stopped = false;
  let cancelTimer = () => {};

  function show(id: string | null) {
    startedAt = now();
    if (id !== null) {
      lastId = id;
      lastIndex = input.promotions.findIndex((entry) => entry.id === id);
    }
    if (current === id) return;
    current = id;
    onShow(id);
  }

  function endOfCurrent() {
    if (current !== null) {
      const seconds = input.promotions.find((entry) => entry.id === current)?.seconds ?? 0;
      return startedAt + seconds * 1000;
    }
    const menuEnd = input.mode === "both" ? startedAt + input.menuSeconds * 1000 : startedAt;
    return Math.max(menuEnd, retryAt);
  }

  function plan() {
    cancelTimer();
    cancelTimer = () => {};
    if (stopped || preparing || input.mode === "menu" || input.promotions.length === 0) return;
    cancelTimer = schedule(() => void advance(), Math.max(0, endOfCurrent() - now()));
  }

  /** The others in order after the last one shown, then that one again. */
  function upcoming() {
    const ids = input.promotions.map(({ id }) => id);
    const known = lastId === null ? -1 : ids.indexOf(lastId);
    // A removed promotion leaves its place to the one that followed it.
    const start = known === -1 ? Math.max(0, lastIndex) : known + 1;
    return ids.map((_, offset) => ids[(start + offset) % ids.length]);
  }

  const isAllowed = (id: string) =>
    input.mode !== "menu" && input.promotions.some((entry) => entry.id === id);

  async function advance() {
    if (current !== null && input.mode === "both") {
      show(null);
      plan();
      return;
    }
    preparing = true;
    let next: string | null = null;
    for (const id of upcoming()) {
      if (!isAllowed(id)) continue;
      const ready = id === current || (await prepare(id));
      if (stopped) return;
      if (ready && isAllowed(id)) {
        next = id;
        break;
      }
    }
    preparing = false;
    if (next === null) {
      retryAt = now() + TV_SHOW_RETRY_MS;
      show(null);
    } else {
      show(next);
    }
    plan();
  }

  return {
    update(next: TvShowInput) {
      input = next;
      if (current !== null && !isAllowed(current)) show(null);
      plan();
    },
    stop() {
      stopped = true;
      cancelTimer();
    },
  };
}
