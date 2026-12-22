import test from "node:test";
import assert from "node:assert/strict";

import { defaultTvConfig } from "./tv-config.ts";
import {
  TV_MAX_STALE_MS,
  TV_POLL_MS,
  TV_RETRY_MS,
  createTvSync,
  isTvState,
  shouldReloadForVersion,
  type TvState,
  type TvSyncSnapshot,
} from "./tv-sync.ts";

function state(name = "Drinks", version = "v1"): TvState {
  return {
    status: "ready",
    version,
    config: defaultTvConfig("3"),
    categories: [{ id: "1", name, slug: "drinks", sortOrder: 0, products: [] }],
    photos: { products: {}, media: {} },
    promotions: [],
    turns: null,
  };
}

function harness(initial: TvState | null) {
  let time = 0;
  let response: unknown = null;
  let timer: { callback: () => void; dueAt: number } | null = null;
  const snapshots: TvSyncSnapshot[] = [];
  const sync = createTvSync({
    initial,
    load: async () => {
      if (response === null) throw new Error("offline");
      return structuredClone(response);
    },
    onSnapshot: (snapshot) => snapshots.push(snapshot),
    now: () => time,
    schedule(callback, delayMs) {
      const entry = { callback, dueAt: time + delayMs };
      timer = entry;
      return () => {
        if (timer === entry) timer = null;
      };
    },
  });
  return {
    sync,
    snapshots,
    respond: (value: unknown) => (response = value),
    pending: () => timer,
    async advance(ms: number) {
      const target = time + ms;
      while (timer && timer.dueAt <= target) {
        const due: { callback: () => void; dueAt: number } = timer;
        timer = null;
        time = due.dueAt;
        due.callback();
        await new Promise((resolve) => setImmediate(resolve));
      }
      time = target;
    },
  };
}

test("unchanged data is not re-emitted; changed data is", async () => {
  const h = harness(state());
  h.sync.start();
  h.respond(state());
  await h.advance(TV_POLL_MS * 3);
  assert.equal(h.snapshots.length, 0);

  h.respond(state("Hot Drinks"));
  await h.advance(TV_POLL_MS);
  assert.equal(h.snapshots.at(-1)?.state?.categories[0].name, "Hot Drinks");
});

test("an outage keeps the menu, shows a notice, then recovers", async () => {
  const h = harness(state());
  h.sync.start();
  await h.advance(TV_POLL_MS);
  assert.equal(h.snapshots.length, 0, "a single missed poll stays silent");
  await h.advance(TV_RETRY_MS);
  assert.equal(h.snapshots.at(-1)?.connectionLost, true);
  assert.ok(h.snapshots.at(-1)?.state);

  h.respond(state("Updated"));
  await h.advance(TV_RETRY_MS);
  assert.equal(h.snapshots.at(-1)?.connectionLost, false);
  assert.equal(h.snapshots.at(-1)?.state?.categories[0].name, "Updated");
});

test("prices are withdrawn after an hour and return with identical data", async () => {
  const h = harness(state());
  h.sync.start();
  await h.advance(TV_MAX_STALE_MS - TV_RETRY_MS);
  assert.ok(h.snapshots.at(-1)?.state);
  await h.advance(TV_RETRY_MS * 2);
  assert.equal(h.snapshots.at(-1)?.state, null);

  h.respond(state());
  await h.advance(TV_RETRY_MS);
  assert.ok(h.snapshots.at(-1)?.state);
});

test("without initial data it loads at once and never invents a menu", async () => {
  const h = harness(null);
  h.respond({ status: "error" });
  h.sync.start();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(h.pending()?.dueAt, TV_RETRY_MS);
  await h.advance(TV_RETRY_MS * 3);
  assert.ok(h.snapshots.every((snapshot) => snapshot.state === null));
});

test("stopping cancels polling", async () => {
  const h = harness(state());
  h.sync.start();
  h.sync.stop();
  assert.equal(h.pending(), null);
});

test("only complete ready payloads are accepted", () => {
  assert.equal(isTvState(state()), true);
  assert.equal(isTvState({ ...state(), categories: [] }), true, "a TV may be left empty");
  assert.equal(isTvState({ ...state(), categories: undefined }), false);
  assert.equal(isTvState({ ...state(), photos: {} }), false);
  assert.equal(isTvState("<html>"), false);
});

test("each new version is reloaded at most once", () => {
  assert.equal(shouldReloadForVersion("v1", "v2", null), true);
  assert.equal(shouldReloadForVersion("v1", "v2", "v2"), false);
  assert.equal(shouldReloadForVersion("v1", "v1", null), false);
  assert.equal(shouldReloadForVersion("", "v2", null), false);
  assert.equal(shouldReloadForVersion("v2", "v1", "v2"), true);
});
