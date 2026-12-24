import test from "node:test";
import assert from "node:assert/strict";

import type { AuthClaimSubject } from "../admin-auth-core.ts";
import {
  checkTvUpload,
  checkTvVideoUpload,
  createTvUploadTicket,
  getTvMediaUrl,
} from "./tv-media-core.ts";
import {
  assignTvMedia,
  hasTransparency,
  inspectTvImage,
  isMp4,
  normalizeTvMedia,
  type TvMedia,
} from "./tv-media.ts";

const ADMIN: AuthClaimSubject = { app_metadata: { role: "halfway_admin" } };
const KEYS = { cloudName: "demo", apiKey: "123", apiSecret: "abcd" };
const ID = "halfway-cafe/tv/11111111-2222-4333-8444-555555555555";

function media(changes: Partial<TvMedia> = {}): TvMedia {
  return {
    publicId: ID,
    version: 5,
    format: "gif",
    animated: true,
    label: "steam.gif",
    target: "category:drinks",
    shape: "photo",
    ...changes,
  };
}

const ascii = (text: string) => Array.from(Buffer.from(text));

function gif(frames: number) {
  const header = [...ascii("GIF89a"), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
  const control = [0x21, 0xf9, 4, 0, 10, 0, 0, 0];
  const image = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0];
  const body = Array.from({ length: frames }, () => [...control, ...image]).flat();
  return Uint8Array.from([...header, ...body, 0x3b]);
}

function webp(chunk: string, flags: number) {
  const size = [0, 0, 0, 0];
  return Uint8Array.from([
    ...ascii("RIFF"),
    ...size,
    ...ascii(`WEBP${chunk}`),
    ...size,
    flags,
    ...size,
  ]);
}

test("the file itself decides its format and whether it moves", () => {
  assert.deepEqual(inspectTvImage(gif(1)), { format: "gif", animated: false });
  assert.deepEqual(inspectTvImage(gif(3)), { format: "gif", animated: true });
  assert.deepEqual(inspectTvImage(webp("VP8X", 0x02)), { format: "webp", animated: true });
  assert.deepEqual(inspectTvImage(webp("VP8X", 0x10)), { format: "webp", animated: false });
  assert.deepEqual(inspectTvImage(webp("VP8 ", 0x02)), { format: "webp", animated: false });

  const padded = (...start: number[]) => Uint8Array.from([...start, ...Array(30).fill(0)]);
  assert.equal(inspectTvImage(padded(0xff, 0xd8, 0xff))?.format, "jpg");
  assert.equal(inspectTvImage(padded(0x89, 0x50, 0x4e, 0x47))?.format, "png");
  assert.equal(inspectTvImage(padded(0, 0, 0, 24, ...ascii("ftypmp42"))), null);
  assert.equal(inspectTvImage(padded(...ascii("<svg onload="))), null);
  assert.equal(inspectTvImage(gif(3).subarray(0, 10)), null);
});

test("images with a transparent background are recognised", () => {
  assert.ok(hasTransparency(webp("VP8X", 0x10)));
  assert.ok(!hasTransparency(webp("VP8X", 0x02)));
  assert.ok(!hasTransparency(webp("VP8 ", 0x10)));
  assert.ok(!hasTransparency(gif(1)));
});

test("saved images outside the TV folder or with broken fields are dropped", () => {
  const good = media();
  assert.deepEqual(
    normalizeTvMedia([
      good,
      good,
      null,
      media({ publicId: "halfway-cafe/set-breakfast/set1--9624d1731928" }),
      media({ publicId: "halfway-cafe/tv/../secret" }),
      media({ publicId: "other/tv/x" }),
      { ...media({ publicId: `${ID}a` }), format: "mp4" },
      { ...media({ publicId: `${ID}b` }), version: "5" },
      media({ publicId: `${ID}c`, target: "header:x" }),
    ]),
    [good],
  );
  assert.deepEqual(normalizeTvMedia("x"), []);
});

test("a product keeps one image, a category can hold several", () => {
  const list = [media({ publicId: "a" }), media({ publicId: "b", target: "item:tea" })];
  const ids = (added: TvMedia) => assignTvMedia(list, added).map(({ publicId }) => publicId);
  assert.deepEqual(ids(media({ publicId: "c" })), ["a", "b", "c"]);
  assert.deepEqual(ids(media({ publicId: "c", target: "item:tea" })), ["a", "c"]);
  assert.deepEqual(ids(media({ publicId: "a", target: "item:tea" })), ["a"]);
});

test("delivery keeps the animation, or only the first frame when stopped", () => {
  const url = getTvMediaUrl(media(), KEYS);
  const pattern = (transformation: string) =>
    new RegExp(
      `^https://res\\.cloudinary\\.com/demo/image/upload/s--[\\w-]{8}--/${transformation}/v5/${ID}\\.gif$`,
    );
  assert.match(url.src, pattern("c_limit,w_640/q_auto/f_webp,fl_awebp"));
  assert.match(url.still, pattern("pg_1/c_limit,w_640/q_auto/f_webp"));
  assert.match(
    getTvMediaUrl(media(), KEYS, 1280).src,
    pattern("c_limit,w_1280/q_auto/f_webp,fl_awebp"),
  );
  assert.ok(!JSON.stringify(url).includes(KEYS.apiSecret));
});

test("only a Halfway admin gets an upload ticket, for one new image file", async () => {
  const ticket = (user: AuthClaimSubject | null, keys: typeof KEYS | null = KEYS) =>
    createTvUploadTicket({
      getUser: async () => user,
      keys,
      uuid: () => ID.split("/")[2],
      now: () => new Date(1_700_000_000_000),
    });
  for (const user of [null, {}, { user_metadata: { role: "halfway_admin" } }]) {
    assert.equal((await ticket(user)).ok, false);
  }
  assert.equal((await ticket(ADMIN, null)).ok, false);

  const result = await ticket(ADMIN);
  assert.ok(result.ok);
  const { signature, ...fields } = result.ticket.fields;
  assert.deepEqual(fields, {
    allowed_formats: "gif,webp,jpg,png",
    overwrite: "false",
    public_id: ID,
    timestamp: "1700000000",
    api_key: "123",
  });
  assert.match(signature, /^[a-f0-9]{40}$/);
  assert.ok(!JSON.stringify(result).includes("abcd"));
});

test("only an answer signed by Cloudinary is accepted", async () => {
  const { createHash } = await import("node:crypto");
  const signature = createHash("sha1").update(`public_id=${ID}&version=5abcd`).digest("hex");
  const answer = { publicId: ID, version: 5, format: "gif", signature };
  const check = async (input: unknown, user: AuthClaimSubject | null = ADMIN) =>
    (await checkTvUpload({ input, getUser: async () => user, keys: KEYS })).ok;

  assert.equal(await check(answer), true);
  assert.equal(await check(answer, null), false);
  assert.equal(await check({ ...answer, version: 6 }), false);
  assert.equal(await check({ ...answer, publicId: `${ID}x` }), false);
  assert.equal(await check({ ...answer, format: "mp4" }), false);
  assert.equal(await check({ ...answer, signature: "" }), false);
  assert.equal(await check(null), false);
});

test("a menu video has its own ticket and is checked like an image", async () => {
  const { createHash } = await import("node:crypto");
  const getUser = async () => ADMIN;
  const result = await createTvUploadTicket({
    getUser,
    keys: KEYS,
    uuid: () => ID.split("/")[2],
    kind: "video",
  });
  assert.ok(result.ok);
  assert.equal(result.ticket.url, "https://api.cloudinary.com/v1_1/demo/video/upload");
  assert.equal(result.ticket.fields.allowed_formats, "mp4");

  const signature = createHash("sha1").update(`public_id=${ID}&version=5abcd`).digest("hex");
  const input = { publicId: ID, version: 5, signature };
  const checked = await checkTvVideoUpload({ input, getUser, keys: KEYS });
  assert.ok(checked.ok);
  assert.match(checked.url, /^https:\/\/res\.cloudinary\.com\/demo\/video\/upload\/s--[\w-]{8}--\/v5\/halfway-cafe\/tv\/[\w-]+\.mp4$/);
  const refused = [
    { input: { ...input, version: 6 }, getUser, keys: KEYS },
    { input, getUser: async () => null, keys: KEYS },
    { input, getUser, keys: null },
  ];
  for (const attempt of refused) assert.equal((await checkTvVideoUpload(attempt)).ok, false);
});

test("only an MP4 file is taken for a video", () => {
  const start = (brand: string) => new Uint8Array([0, 0, 0, 32, ...ascii(`ftyp${brand}`)]);
  assert.ok(isMp4(start("isom")));
  assert.ok(isMp4(start("mp42")));
  assert.ok(!isMp4(start("qt  ")));
  assert.ok(!isMp4(new Uint8Array(ascii("GIF89a, not a video"))));
});
