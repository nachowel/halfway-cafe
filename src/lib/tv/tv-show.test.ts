import test from "node:test";
import assert from "node:assert/strict";

import { TV_SHOW_RETRY_MS, createTvShow, type TvShowInput, type TvTurns } from "./tv-show.ts";

const promo = (id: string, seconds = 30) => ({ id, seconds });
const both = (...promotions: TvShowInput["promotions"]): TvShowInput => ({
  mode: "both",
  menuSeconds: 60,
  promotions,
});

function harness(clockError = 0, loadSeconds = 0) {
  let time = 0;
  let timer: { callback: () => void; dueAt: number } | null = null;
  const broken = new Set<string>();
  const log: string[] = [];
  const show = createTvShow({
    onShow: (id) => log.push(`${time / 1000}:${id ?? "menu"}`),
    prepare: async (id) => {
      time += loadSeconds * 1000;
      return !broken.has(id);
    },
    now: () => time,
    clock: () => time + clockError * 1000,
    schedule(callback, delayMs) {
      const entry = { callback, dueAt: time + delayMs };
      timer = entry;
      return () => {
        if (timer === entry) timer = null;
      };
    },
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  return {
    show,
    log,
    broken,
    async advance(seconds: number) {
      const target = time + seconds * 1000;
      while (timer && timer.dueAt <= target) {
        const due: { callback: () => void; dueAt: number } = timer;
        timer = null;
        time = Math.max(time, due.dueAt);
        due.callback();
        await settle();
      }
      time = target;
    },
  };
}

test("menu, promotion, menu, next promotion, each for its own time", async () => {
  const { show, log, advance } = harness();
  show.update(both(promo("a", 30), promo("b", 10)));
  await advance(230);
  assert.deepEqual(log, ["60:a", "90:menu", "150:b", "160:menu", "220:a"]);
});

test("menu only never leaves the menu, and slideshow only never returns to it", async () => {
  const menu = harness();
  menu.show.update({ ...both(promo("a")), mode: "menu" });
  await menu.advance(1000);
  assert.deepEqual(menu.log, []);

  const slides = harness();
  slides.show.update({ ...both(promo("a", 20), promo("b", 10)), mode: "slideshow" });
  await slides.advance(55);
  assert.deepEqual(slides.log, ["0:a", "20:b", "30:a", "50:b"]);

  const single = harness();
  single.show.update({ ...both(promo("a", 20)), mode: "slideshow" });
  await single.advance(100);
  assert.deepEqual(single.log, ["0:a"]);
});

test("no promotions, or none that load, keeps the menu", async () => {
  for (const mode of ["both", "slideshow"] as const) {
    const { show, log, broken, advance } = harness();
    show.update({ ...both(), mode });
    await advance(300);
    broken.add("a");
    show.update({ ...both(promo("a")), mode });
    await advance(300);
    assert.equal(log.length, 0);
    broken.clear();
    await advance(60 + TV_SHOW_RETRY_MS / 1000);
    assert.equal(log[0]?.split(":")[1], "a");
  }
});

test("a broken promotion is skipped and the next one takes its turn", async () => {
  const { show, log, broken, advance } = harness();
  broken.add("a");
  show.update(both(promo("a"), promo("b")));
  await advance(60);
  assert.deepEqual(log, ["60:b"]);
});

test("a refresh keeps the time already spent, and a removed promotion ends at once", async () => {
  const { show, log, advance } = harness();
  show.update(both(promo("a"), promo("b"), promo("c")));
  await advance(40);
  show.update(both(promo("a"), promo("b"), promo("c")));
  await advance(30);
  assert.deepEqual(log, ["60:a"]);
  show.update(both(promo("b"), promo("c")));
  assert.deepEqual(log, ["60:a", "70:menu"]);
  await advance(60);
  assert.equal(log.at(-1), "130:b");
  show.update({ ...both(promo("b")), mode: "menu" });
  assert.equal(log.at(-1), "130:menu");
});

const turns = (startsAt: number): TvTurns => ({
  startsAt: startsAt * 1000,
  cycleSeconds: 60,
  turnSeconds: 20,
});

test("with turns, each promotion starts and ends at its fixed time", async () => {
  const { show, log, advance } = harness();
  show.update({ ...both(promo("a", 20), promo("b", 10)), turns: turns(45) });
  await advance(250);
  assert.deepEqual(log, ["45:a", "65:menu", "105:b", "115:menu", "165:a", "185:menu", "225:b", "235:menu"]);
});

test("two TVs taking turns never show promotions together, even with uneven clocks", async () => {
  for (const [errorTwo, errorThree] of [[0, 0], [3, -3], [-3, 3]]) {
    const spans = await Promise.all(
      [harness(errorTwo), harness(errorThree)].map(async ({ show, log, advance }, index) => {
        show.update({ ...both(promo("a", 20), promo("b", 5)), turns: turns(45 + index * 30) });
        await advance(600);
        const times = log.map((entry) => Number(entry.split(":")[0]));
        return times.filter((_, at) => at % 2 === 0).map((start, at) => [start, times[at * 2 + 1]]);
      }),
    );
    assert.ok(spans[0].length >= 8 && spans[1].length >= 8);
    for (const [start, end] of spans[0]) {
      for (const [otherStart, otherEnd] of spans[1]) {
        assert.ok(end <= otherStart || otherEnd <= start, `${start}-${end} ${otherStart}-${otherEnd}`);
      }
    }
  }
});

test("a slow image shortens its turn or skips it, but never moves the end", async () => {
  const late = harness(0, 14);
  late.show.update({ ...both(promo("a", 20)), turns: turns(45) });
  await late.advance(80);
  assert.deepEqual(late.log, ["51:a", "65:menu"]);

  const tooLate = harness(0, 26);
  tooLate.show.update({ ...both(promo("a", 20)), turns: turns(45) });
  await tooLate.advance(80);
  assert.ok(!tooLate.log.some((entry) => Number(entry.split(":")[0]) < 105));
});

test("new turns return to the menu, and without them the TV is independent again", async () => {
  const { show, log, advance } = harness();
  show.update(both(promo("a", 30)));
  await advance(70);
  show.update({ ...both(promo("a", 30)), turns: turns(115) });
  assert.deepEqual(log, ["60:a", "70:menu"]);
  await advance(50);
  assert.equal(log.at(-1), "115:a");
  show.update(both(promo("a", 30)));
  await advance(120);
  assert.deepEqual(log.slice(3), ["145:menu", "205:a", "235:menu"]);
});

test("a promotion switched off while it loads is not shown", async () => {
  let finish: (ready: boolean) => void = () => {};
  const shown: (string | null)[] = [];
  const show = createTvShow({
    onShow: (id) => shown.push(id),
    prepare: () => new Promise((resolve) => (finish = resolve)),
    now: () => 0,
    schedule: (callback) => {
      queueMicrotask(callback);
      return () => {};
    },
  });
  show.update({ ...both(promo("a")), mode: "slideshow" });
  await new Promise((resolve) => setImmediate(resolve));
  show.update({ ...both(), mode: "slideshow" });
  finish(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(shown, []);
  show.stop();
});
