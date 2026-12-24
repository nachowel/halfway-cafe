import test from "node:test";
import assert from "node:assert/strict";

import { TV_CANVA_RETRY_MS, createTvCanvaShow } from "./tv-canva-show.ts";

const MINUTE = 60_000;
const ONE = { image: "one", plates: [] };
const TWO = { image: "two", plates: [] };
const NEW = { image: "new", plates: [] };

/** A show with a clock and image loading that the test controls. */
function setup() {
  let now = 0;
  let timers: { at: number; run: () => void }[] = [];
  const broken = new Set<string>();
  const slow = new Map<string, () => void>();
  const shown: string[] = [];
  const loads: string[] = [];
  const settle = async () => {
    for (let index = 0; index < 10; index += 1) await Promise.resolve();
  };
  const show = createTvCanvaShow<string>({
    clock: () => now,
    schedule: (run, delay) => {
      const timer = { at: now + delay, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((entry) => entry !== timer);
      };
    },
    load: async (src) => {
      loads.push(src);
      if (broken.has(src)) throw new Error("broken");
      if (slow.has(src)) await new Promise<void>((resolve) => slow.set(src, resolve));
      return src;
    },
    onShow: ({ image, plates }, loaded) => {
      assert.equal(image, loaded.image);
      assert.equal(plates.length, loaded.plates.length);
      shown.push(image);
    },
  });
  return {
    broken,
    loads,
    show,
    shown,
    settle,
    slow,
    async pass(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = timers.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers = timers.filter((entry) => entry !== next);
        now = next.at;
        next.run();
        await settle();
      }
      now = end;
    },
    timers: () => timers.length,
  };
}

test("two pictures take turns, each for the chosen time", async () => {
  const { pass, settle, show, shown } = setup();
  show.update([ONE, TWO], 30);
  await settle();
  assert.deepEqual(shown, ["one"]);
  await pass(30 * MINUTE - 1);
  assert.deepEqual(shown, ["one"]);
  await pass(1);
  assert.deepEqual(shown, ["one", "two"]);
  await pass(60 * MINUTE);
  assert.deepEqual(shown, ["one", "two", "one", "two"]);
});

test("a single picture never changes or loads again", async () => {
  const { loads, pass, settle, show, timers } = setup();
  show.update([ONE], 10);
  await settle();
  await pass(24 * 60 * MINUTE);
  assert.deepEqual(loads, ["one"]);
  assert.equal(timers(), 0);
});

test("every file is downloaded once, however often the pictures change", async () => {
  const { loads, pass, settle, show, shown } = setup();
  show.update([{ image: "one", plates: ["1a", "1b"] }, { image: "two", plates: ["2a", "2b"] }], 1);
  await settle();
  await pass(100 * MINUTE);
  assert.equal(shown.length, 101);
  assert.deepEqual(loads.sort(), ["1a", "1b", "2a", "2b", "one", "two"]);
});

test("a replaced picture is let go and the kept one is not loaded again", async () => {
  const { loads, pass, settle, show } = setup();
  show.update([ONE, TWO], 1);
  await settle();
  await pass(5 * MINUTE);
  show.update([ONE, NEW], 1);
  await settle();
  await pass(5 * MINUTE);
  assert.deepEqual(loads, ["one", "two", "new"]);
  // Two was released, so choosing it again has to load it.
  show.update([ONE, TWO], 1);
  await settle();
  await pass(5 * MINUTE);
  assert.deepEqual(loads, ["one", "two", "new", "two"]);
});

test("a picture waits for its plates, but a first one shows without a broken plate", async () => {
  const { broken, pass, settle, show, shown } = setup();
  broken.add("1a").add("2a");
  show.update([{ image: "one", plates: ["1a"] }, { image: "two", plates: ["2a"] }], 1);
  await settle();
  assert.deepEqual(shown, ["one"]);
  await pass(3 * MINUTE);
  assert.deepEqual(shown, ["one"]);
  broken.clear();
  await pass(TV_CANVA_RETRY_MS);
  assert.deepEqual(shown, ["one", "two"]);
});

test("the current picture stays until the next one has fully loaded", async () => {
  const { pass, settle, show, shown, slow } = setup();
  slow.set("two", () => {});
  show.update([ONE, TWO], 10);
  await settle();
  await pass(15 * MINUTE);
  assert.deepEqual(shown, ["one"]);
  slow.get("two")!();
  await settle();
  assert.deepEqual(shown, ["one", "two"]);
});

test("a picture that cannot load leaves the other one, and is tried again", async () => {
  const { broken, pass, settle, show, shown } = setup();
  broken.add("two");
  show.update([ONE, TWO], 10);
  await settle();
  await pass(25 * MINUTE);
  assert.deepEqual(shown, ["one"]);
  broken.clear();
  await pass(TV_CANVA_RETRY_MS);
  assert.deepEqual(shown, ["one", "two"]);
});

test("when the first picture is broken at the start, the second shows at once", async () => {
  const { broken, settle, show, shown } = setup();
  broken.add("one");
  show.update([ONE, TWO], 10);
  await settle();
  assert.deepEqual(shown, ["two"]);
});

test("when nothing loads, both are tried again later", async () => {
  const { broken, pass, settle, show, shown } = setup();
  broken.add("one").add("two");
  show.update([ONE, TWO], 10);
  await settle();
  assert.deepEqual(shown, []);
  broken.clear();
  await pass(TV_CANVA_RETRY_MS);
  assert.deepEqual(shown, ["one"]);
});

test("a refresh or a new time keeps the time already spent", async () => {
  const { pass, settle, show, shown } = setup();
  show.update([ONE, TWO], 30);
  await settle();
  await pass(20 * MINUTE);
  show.update([{ ...ONE }, { ...TWO }], 30);
  await pass(9 * MINUTE);
  assert.deepEqual(shown, ["one"]);
  show.update([ONE, TWO], 60);
  await pass(30 * MINUTE);
  assert.deepEqual(shown, ["one"]);
  await pass(MINUTE);
  assert.deepEqual(shown, ["one", "two"]);
});

test("replacing or choosing a picture changes only what must change", async () => {
  const { pass, settle, show, shown } = setup();
  show.update([ONE, TWO], 10);
  await settle();
  show.update([ONE, NEW], 10);
  await settle();
  assert.deepEqual(shown, ["one"]);
  await pass(10 * MINUTE);
  assert.deepEqual(shown, ["one", "new"]);
  show.update([TWO], 10);
  await settle();
  await pass(60 * MINUTE);
  assert.deepEqual(shown, ["one", "new", "two"]);
});

test("a picture that arrives after a change or a stop is ignored", async () => {
  const { settle, show, shown, slow, timers } = setup();
  slow.set("one", () => {});
  show.update([ONE], 10);
  await settle();
  show.update([TWO], 10);
  await settle();
  slow.get("one")!();
  await settle();
  assert.deepEqual(shown, ["two"]);

  slow.set("new", () => {});
  show.update([NEW, ONE], 10);
  await settle();
  show.stop();
  slow.get("new")!();
  await settle();
  assert.deepEqual(shown, ["two"]);
  assert.equal(timers(), 0);
});
