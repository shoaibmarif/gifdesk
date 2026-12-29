import assert from "node:assert/strict";
import { test } from "node:test";
import { compressGif } from "./compress.ts";
import { compositeFrames, decodeGif } from "./decode.ts";
import { ENCODE_DEFAULTS, GifEncoder, type EncodeOptions } from "./encode.ts";
import { lzwDecode, lzwEncode } from "./lzw.ts";
import { medianCut } from "./quantize.ts";
import { resizeRgba } from "./resize.ts";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("LZW survives a round trip at every code size, including dictionary resets", () => {
  for (const bits of [2, 3, 5, 8]) {
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 30, 700, 60_000]) {
      const src = Uint8Array.from({ length: n }, () => Math.floor(rnd() * (1 << bits)));
      const back = lzwDecode(lzwEncode(src, bits), bits, n);
      assert.ok(back.complete);
      assert.deepEqual(back.indices, src);
      const flat = new Uint8Array(n);
      assert.deepEqual(lzwDecode(lzwEncode(flat, bits), bits, n).indices, flat);
    }
  }
});

const solid = (w: number, h: number, rgba: number[]) =>
  Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => rgba[i % 4]!);

function encode(frames: Uint8ClampedArray[], w: number, h: number, o: Partial<EncodeOptions> = {}) {
  const e = new GifEncoder({ ...ENCODE_DEFAULTS, dither: "none", width: w, height: h, ...o });
  for (const f of frames) e.addFrame(f, 8);
  return e.finish();
}

test("frames come back as seen, with differencing on and off", () => {
  const a = solid(20, 10, [255, 0, 0, 255]);
  const b = a.slice();
  b.set([0, 0, 255, 255], (3 * 20 + 5) * 4);
  for (const differencing of [true, false]) {
    for (const sample of [undefined, b]) {
      const gif = decodeGif(encode([a, b, b, a], 20, 10, { differencing, sample }));
      assert.equal(gif.plays, 0);
      assert.equal(gif.truncated, false);
      const seen = [...compositeFrames(gif)].length;
      assert.equal(seen, 4);
      const frames: Uint8ClampedArray[] = [];
      for (const f of compositeFrames(gif)) frames.push(f.slice());
      assert.deepEqual(frames, [a, b, b, a]);
      assert.equal(gif.frames[1]!.delay, 8);
      if (differencing) assert.equal(gif.frames[1]!.width, 1);
    }
  }
});

test("transparent frames do not smear and loop counts are kept", () => {
  const a = solid(4, 4, [0, 0, 0, 0]);
  const b = a.slice();
  a.set([10, 200, 30, 255], 0);
  b.set([10, 200, 30, 255], 60);
  const gif = decodeGif(encode([a, b], 4, 4, { transparent: true, plays: 3 }));
  assert.equal(gif.plays, 3);
  const frames: Uint8ClampedArray[] = [];
  for (const f of compositeFrames(gif)) frames.push(f.slice());
  assert.deepEqual(frames, [a, b]);
  assert.equal(decodeGif(encode([a], 4, 4, { plays: 1 })).plays, 1);
});

test("disposal 3 restores what was there before", () => {
  const gif = decodeGif(encode([solid(2, 2, [255, 0, 0, 255]), solid(2, 2, [0, 255, 0, 255]), solid(2, 2, [255, 0, 0, 255])], 2, 2));
  gif.frames[1]!.disposal = 3;
  gif.frames[2]!.indices.fill(gif.frames[2]!.transparent);
  const last = [...compositeFrames(gif)].at(-1)!;
  assert.deepEqual([...last.subarray(0, 4)], [255, 0, 0, 255]);
});

test("a cut-off file keeps its full frames; other files are refused in plain words", () => {
  const noise = () => solid(30, 30, [0, 0, 0, 255]).map((v, i) => (i % 4 === 3 ? 255 : rnd() * 255));
  const full = encode([noise(), noise()], 30, 30);
  const cut = decodeGif(full.slice(0, full.length - 40));
  assert.equal(cut.truncated, true);
  assert.equal(cut.frames.length, 1);
  assert.throws(() => decodeGif(new Uint8Array([1, 2, 3])), /not a GIF/);
});

test("median cut keeps few colours exact and respects the limit", () => {
  const px = solid(2, 1, [0, 0, 0, 255]);
  px.set([250, 0, 0, 255], 4);
  assert.deepEqual([...medianCut([px], 8)].sort((x, y) => x - y), [0, 0, 0, 0, 0, 250]);
  const many = Uint8ClampedArray.from({ length: 40_000 }, (_, i) => (i % 4 === 3 ? 255 : rnd() * 255));
  assert.equal(medianCut([many], 16).length, 48);
});

test("compressor shrinks, merges delays, crops and hits a target", () => {
  const w = 80;
  const frames = Array.from({ length: 6 }, (_, f) =>
    Uint8ClampedArray.from({ length: w * w * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 3 + f * 40 + rnd() * 40) % 255)),
  );
  const src = encode(frames, w, w);
  const base = { colors: 32, scale: 1, keepEvery: 1, lossy: 0, dither: "none", trimStart: 0, trimEnd: 0, crop: null, targetBytes: 0 } as const;
  assert.ok(compressGif(src, base).bytes.length < src.length);
  const half = decodeGif(compressGif(src, { ...base, keepEvery: 2 }).bytes);
  assert.deepEqual(half.frames.map((f) => f.delay), [16, 16, 16]);
  const cropped = compressGif(src, { ...base, crop: { x: 0.5, y: 0, w: 0.5, h: 0.25 } });
  assert.deepEqual([cropped.width, cropped.height], [40, 20]);
  const target = Math.round(src.length / 6);
  const hit = compressGif(src, { ...base, targetBytes: target });
  assert.ok(hit.metTarget && hit.bytes.length <= target);
  assert.equal(compressGif(src, { ...base, targetBytes: 50 }).metTarget, false);
});

test("resize averages and never bleeds colour from see-through pixels", () => {
  const px = solid(2, 2, [200, 100, 0, 255]);
  px.set([0, 0, 0, 0], 0);
  assert.deepEqual([...resizeRgba(px, 2, 2, 1, 1)], [200, 100, 0, 191]);
});
