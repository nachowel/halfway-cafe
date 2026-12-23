import test from "node:test";
import assert from "node:assert/strict";

import {
  TV_CANVA_PLATES,
  TV_CANVA_PLATE_SIZE,
  TV_CANVA_SIZE,
  getTvCanvaView,
  isTvCanvaSize,
} from "./tv-canva.ts";
import { defaultTvConfig } from "./tv-config.ts";
import { getTvCanvaUrls } from "./tv-media-core.ts";

const IMAGE = {
  publicId: "halfway-cafe/tv/menu",
  version: 2,
  format: "png",
  animated: false,
  label: "menu.png",
} as const;

test("each plate is trimmed by 4 pixels around the same centre", () => {
  assert.equal(TV_CANVA_PLATE_SIZE, 344);
  assert.equal(TV_CANVA_PLATES.length, 7);
  const centres = TV_CANVA_PLATES.map(({ left, top }) => [left + 172, top + 172]);
  assert.deepEqual(centres[0], [118 + 176, 236 + 176]);
  assert.deepEqual(centres[6], [3370 + 176, 239 + 176]);
  for (const { left, top } of TV_CANVA_PLATES) {
    assert.ok(left >= 0 && left + TV_CANVA_PLATE_SIZE <= TV_CANVA_SIZE.width);
    assert.ok(top >= 0 && top + TV_CANVA_PLATE_SIZE <= TV_CANVA_SIZE.height);
  }
});

test("the picture keeps its 3840 pixels and the plates are small signed files", () => {
  const { image, plates } = getTvCanvaUrls(IMAGE, { cloudName: "demo", apiSecret: "abcd" });
  assert.match(image, /\/s--[\w-]{8}--\/c_limit,w_3840\/q_90:444\/f_jpg\/v2\/halfway-cafe\/tv\/menu\.png$/);
  assert.equal(new Set(plates).size, 7);
  assert.match(plates[0], /\/c_crop,g_north_west,h_344,w_344,x_122,y_240\//);
  assert.ok(!JSON.stringify({ image, plates }).includes("abcd"));
});

test("the live menu shows unless the mode, the picture and its address are all there", () => {
  const urls = { image: "a", plates: ["b"] };
  const canva = { [IMAGE.publicId]: urls };
  const config = { ...defaultTvConfig("1"), boardMode: "canva" as const, canvaImage: IMAGE };
  assert.deepEqual(getTvCanvaView(config, { canva }), { ...urls, spinSeconds: 120 });
  assert.equal(getTvCanvaView({ ...config, boardMode: "live" }, { canva }), null);
  assert.equal(getTvCanvaView({ ...config, canvaImage: null }, { canva }), null);
  assert.equal(getTvCanvaView(config, { canva: {} }), null);
  assert.equal(getTvCanvaView(config, {}), null);
});

test("only the exact picture size is accepted", () => {
  assert.ok(isTvCanvaSize({ width: 3840, height: 2150 }));
  assert.ok(!isTvCanvaSize({ width: 3840, height: 2160 }));
  assert.ok(!isTvCanvaSize({ width: 1920, height: 1075 }));
});
