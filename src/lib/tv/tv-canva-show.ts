import type { TvCanvaUrls } from "./tv-media.ts";

/** How soon a picture that could not load is tried again. */
export const TV_CANVA_RETRY_MS = 60_000;

export interface TvCanvaLoaded<Loaded> {
  image: Loaded;
  /** Null for a plate that could not load. */
  plates: (Loaded | null)[];
}

/**
 * Decides which Canva picture is on the screen. The next one is shown only
 * after it and its plates have fully loaded; until then, and when it cannot
 * load, the current one stays. Every file is downloaded once and kept for as
 * long as its picture is in use.
 */
export function createTvCanvaShow<Loaded>({
  load,
  prepare = async () => {},
  onShow,
  clock = () => Date.now(),
  schedule = (callback, delayMs) => {
    const id = setTimeout(callback, delayMs);
    return () => clearTimeout(id);
  },
}: {
  load: (src: string) => Promise<Loaded>;
  /** Makes a kept image ready to be painted at once. */
  prepare?: (loaded: Loaded) => Promise<void>;
  onShow: (picture: TvCanvaUrls, loaded: TvCanvaLoaded<Loaded>) => void;
  clock?: () => number;
  schedule?: (callback: () => void, delayMs: number) => () => void;
}) {
  let pictures: TvCanvaUrls[] = [];
  let swapMs = 0;
  let settings = "";
  let shown: { image: string; at: number } | null = null;
  /** Changes with every new plan, so an answer to an old one is ignored. */
  let plan = 0;
  let cancel = () => {};
  const files = new Map<string, Promise<Loaded>>();

  function getFile(src: string) {
    const kept = files.get(src);
    if (kept) return kept;
    const file = load(src);
    files.set(src, file);
    file.catch(() => {
      if (files.get(src) === file) files.delete(src);
    });
    return file;
  }

  async function getPicture({ image, plates }: TvCanvaUrls): Promise<TvCanvaLoaded<Loaded>> {
    const [main, ...others] = await Promise.allSettled([image, ...plates].map(getFile));
    if (main.status === "rejected") throw main.reason;
    const loaded = others.map((plate) => (plate.status === "fulfilled" ? plate.value : null));
    // Still plates are better than no picture, but not than a complete one.
    if (shown && loaded.includes(null)) throw new Error("A plate could not load");
    await Promise.all([main.value, ...loaded].map((file) => file && prepare(file)));
    return { image: main.value, plates: loaded };
  }

  function waitForTurn() {
    const next = pictures.filter(({ image }) => image !== shown?.image);
    if (!shown || next.length === 0) return;
    // Early, so that the first change is on time too. A failure is tried again then.
    getPicture(next[0]).catch(() => {});
    cancel = schedule(() => void showFirstOf(next), Math.max(0, shown.at + swapMs - clock()));
  }

  async function showFirstOf(candidates: TvCanvaUrls[]) {
    const current = plan;
    for (const picture of candidates) {
      try {
        const loaded = await getPicture(picture);
        if (current !== plan) return;
        shown = { image: picture.image, at: clock() };
        onShow(picture, loaded);
        waitForTurn();
        return;
      } catch {
        if (current !== plan) return;
      }
    }
    cancel = schedule(() => void showFirstOf(candidates), TV_CANVA_RETRY_MS);
  }

  function reset() {
    plan += 1;
    cancel();
    cancel = () => {};
  }

  return {
    /** Safe to call with the same settings; the time already spent is kept. */
    update(next: TvCanvaUrls[], swapMinutes: number) {
      const key = JSON.stringify([next.map(({ image }) => image), swapMinutes]);
      if (key === settings) return;
      settings = key;
      pictures = next;
      swapMs = swapMinutes * 60_000;
      reset();
      const used = new Set(pictures.flatMap(({ image, plates }) => [image, ...plates]));
      files.forEach((_, src) => {
        if (!used.has(src)) files.delete(src);
      });
      if (pictures.some(({ image }) => image === shown?.image)) waitForTurn();
      else void showFirstOf(pictures);
    },
    stop() {
      reset();
      files.clear();
    },
  };
}
