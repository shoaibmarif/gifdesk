import assert from "node:assert/strict";
import { test } from "node:test";
import { findOverlap, rowHashes, splitParts, stitchLayout, type StitchOptions } from "./stitch.ts";

const options: StitchOptions = { direction: "vertical", match: "smallest", fixed: 1000, gap: 0, align: "center" };
const pieces = [{ w: 1080, h: 2400 }, { w: 540, h: 960 }];

/** RGBA picture whose row y is filled from seeds[y], so equal seeds give equal rows. */
function picture(seeds: number[], width = 16) {
  const data = new Uint8ClampedArray(seeds.length * width * 4);
  seeds.forEach((seed, y) => {
    for (let x = 0; x < width; x++) data.set([seed & 255, (seed >> 8) & 255, (seed * 7 + x) & 255, 255], (y * width + x) * 4);
  });
  return rowHashes(data, width);
}
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const flat = (count: number) => Array<number>(count).fill(60_000);

test("vertical join matches widths and stacks without seams", () => {
  const small = stitchLayout(pieces, options);
  assert.deepEqual([small.width, small.height], [540, 1200 + 960]);
  assert.deepEqual(small.scales, [0.5, 1]);
  assert.deepEqual(small.rects[1], { x: 0, y: 1200, w: 540, h: 960 });
  const large = stitchLayout(pieces, { ...options, match: "largest", gap: 10 });
  assert.deepEqual([large.width, large.height], [1080, 2400 + 10 + 1920]);
  assert.equal(stitchLayout(pieces, { ...options, match: "fixed" }).width, 1000);
});

test("horizontal join and alignment without matching", () => {
  const wide = stitchLayout(pieces, { ...options, direction: "horizontal", gap: 16 });
  assert.deepEqual([wide.width, wide.height], [432 + 16 + 540, 960]);
  const kept = stitchLayout(pieces, { ...options, match: "none", align: "end" });
  assert.deepEqual(kept.rects[1], { x: 540, y: 2400, w: 540, h: 960 });
  assert.equal(stitchLayout(pieces, { ...options, match: "none" }).rects[1]?.x, 270);
});

test("forty tall screenshots are split into equal parts inside the limits", () => {
  const parts = splitParts(1080, 96_000, "vertical", 120_000_000, 16_384);
  assert.equal(parts.length, 6);
  assert.equal(parts.reduce((sum, part) => sum + part.h, 0), 96_000);
  assert.ok(parts.every((part) => part.h === 16_000));
  const phone = splitParts(1080, 40_001, "vertical", 16_777_216, 16_384);
  assert.ok(phone.every((part) => part.h * part.w <= 16_777_216));
  assert.equal(splitParts(1080, 9000, "vertical", 120_000_000, 16_384).length, 1);
});

test("finds a known overlap", () => {
  const a = picture(range(0, 400));
  assert.deepEqual(findOverlap(a, picture(range(320, 720))), { cutA: 0, cutB: 80, rows: 80 });
  assert.deepEqual(findOverlap(a, picture(range(360, 760))), { cutA: 0, cutB: 40, rows: 40 });
});

test("cuts a fixed footer and header around the overlap", () => {
  const a = picture([...range(0, 380), ...range(9000, 9020)]);
  const b = picture([...range(8000, 8030), ...range(320, 690)]);
  assert.deepEqual(findOverlap(a, b), { cutA: 20, cutB: 90, rows: 60 });
});

test("ignores short matches, unrelated pictures and blank space", () => {
  assert.equal(findOverlap(picture(range(0, 400)), picture(range(361, 761))), null);
  assert.equal(findOverlap(picture(range(0, 400)), picture(range(1000, 1400))), null);
  assert.equal(findOverlap(picture([...range(0, 300), ...flat(100)]), picture([...flat(100), ...range(1000, 1300)])), null);
});
