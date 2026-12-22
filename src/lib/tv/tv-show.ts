import type { TvDisplayMode } from "./tv-config.ts";

export interface TvShowInput {
  mode: TvDisplayMode;
  menuSeconds: number;
  /** Promotions that may be shown now, in order. */
  promotions: { id: string; seconds: number }[];
  /** Set when TV 2 and TV 3 take turns; only used in "both". */
  turns?: TvTurns | null;
}

/** The times when this TV, and not the other one, may show a promotion. */
export interface TvTurns {
  /** First turn, in milliseconds of the correct time. */
  startsAt: number;
  cycleSeconds: number;
  /** Longest time one promotion may take. */
  turnSeconds: number;
}

interface TvShowOptions {
  /** Null is the menu. */
  onShow: (id: string | null) => void;
  /** Loads a promotion out of sight; false when its image cannot be shown. */
  prepare: (id: string) => Promise<boolean>;
  /** Drops a promotion that was prepared but will not be shown. */
  release?: (id: string) => void;
  /** The correct time in milliseconds, the same on every TV. */
  clock?: () => number;
  now?: () => number;
  schedule?: (callback: () => void, delayMs: number) => () => void;
}

/** Wait before trying again when no promotion could be loaded. */
export const TV_SHOW_RETRY_MS = 15_000;
/** A turn loads its promotion this long before it starts. */
export const TV_TURN_PREPARE_MS = 8_000;
/** A turn with less time left than this is skipped. */
const MIN_TURN_MS = 4_000;

/**
 * Decides what TV 2 or TV 3 shows, with a single timer. "both" goes menu,
 * promotion, menu, next promotion. What is on screen stays until the next part
 * is ready, and the menu is always the fallback. Updates that do not affect
 * the current part keep the time it has already been shown.
 *
 * With `turns`, promotions start and end at fixed times instead, so a slow
 * image makes a promotion shorter and never runs into the other TV's turn.
 */
export function createTvShow({
  onShow,
  prepare,
  release = () => {},
  clock = () => Date.now(),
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
  /** Prepared, and waiting for its turn to start. */
  let ready: string | null = null;
  let lastTurn = 0;
  let turnEnd = 0;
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
    if (stopped || preparing) return;
    if (ready !== null && !(input.turns && isAllowed(ready))) {
      release(ready);
      ready = null;
    }
    if (input.mode === "menu" || input.promotions.length === 0) return;
    if (input.turns) {
      const at =
        current !== null
          ? turnEnd
          : nextTurn(input.turns) - (ready === null ? TV_TURN_PREPARE_MS : 0);
      cancelTimer = schedule(() => void advanceTurn(), Math.max(0, at - clock()));
      return;
    }
    cancelTimer = schedule(() => void advance(), Math.max(0, endOfCurrent() - now()));
  }

  /** Start of the turn in progress if it is still worth joining, or of the next one. */
  function nextTurn({ startsAt, cycleSeconds, turnSeconds }: TvTurns) {
    const cycle = cycleSeconds * 1000;
    const passed = Math.max(0, Math.floor((clock() - startsAt) / cycle));
    const start = startsAt + passed * cycle;
    const left = start + turnSeconds * 1000 - clock();
    return start === lastTurn || left < MIN_TURN_MS ? start + cycle : start;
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

  async function prepareNext() {
    preparing = true;
    let next: string | null = null;
    for (const id of upcoming()) {
      if (!isAllowed(id)) continue;
      const loaded = id === current || (await prepare(id));
      if (stopped) return null;
      if (loaded && isAllowed(id)) {
        next = id;
        break;
      }
      if (loaded) release(id);
    }
    preparing = false;
    return next;
  }

  async function advanceTurn() {
    if (current !== null) {
      show(null);
    } else if (ready === null) {
      ready = await prepareNext();
      if (stopped) return;
      // Nothing could be loaded: leave this turn to the menu.
      if (ready === null && input.turns) lastTurn = nextTurn(input.turns);
    } else if (input.turns) {
      const start = nextTurn(input.turns);
      if (clock() >= start) {
        const id = ready;
        const seconds = input.promotions.find((entry) => entry.id === id)?.seconds ?? 0;
        ready = null;
        lastTurn = start;
        turnEnd = start + Math.min(seconds, input.turns.turnSeconds) * 1000;
        if (turnEnd - clock() < MIN_TURN_MS) release(id);
        else show(id);
      }
    }
    plan();
  }

  async function advance() {
    if (current !== null && input.mode === "both") {
      show(null);
      plan();
      return;
    }
    const next = await prepareNext();
    if (stopped) return;
    if (input.turns) {
      // Alternation was switched on while this one was loading.
      if (next !== current) ready = next;
      plan();
      return;
    }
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
      const newTurns =
        next.turns && JSON.stringify(next.turns) !== JSON.stringify(input.turns ?? null);
      input = next;
      if (current !== null && (newTurns || !isAllowed(current))) show(null);
      plan();
    },
    stop() {
      stopped = true;
      cancelTimer();
    },
  };
}
