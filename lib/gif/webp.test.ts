import assert from "node:assert/strict";
import { test } from "node:test";
import { joinWebp } from "./webp.ts";

const text = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
/** A still file with a colour profile that must be dropped and an odd-sized picture chunk. */
const still = new Uint8Array([
  ...[..."RIFF"].map((c) => c.charCodeAt(0)), 26, 0, 0, 0, ...[..."WEBPICCP"].map((c) => c.charCodeAt(0)), 2, 0, 0, 0, 9, 9,
  ...[..."VP8 "].map((c) => c.charCodeAt(0)), 3, 0, 0, 0, 1, 2, 3, 0,
]);

test("joins stills into an animation with correct sizes and padding", () => {
  const out = joinWebp([{ file: still, delayMs: 80 }, { file: still, delayMs: 300 }], { width: 320, height: 240, plays: 2 });
  const view = new DataView(out.buffer);
  assert.equal(view.getUint32(4, true), out.length - 8);
  const names: string[] = [];
  const delays: number[] = [];
  for (let at = 12; at < out.length; ) {
    names.push(text(out, at));
    if (names.at(-1) === "ANIM") assert.equal(view.getUint16(at + 12, true), 2);
    if (names.at(-1) === "ANMF") {
      delays.push(view.getUint16(at + 20, true));
      assert.equal(view.getUint16(at + 14, true), 319);
      assert.equal(text(out, at + 24), "VP8 ");
    }
    at += 8 + view.getUint32(at + 4, true);
  }
  assert.deepEqual(names, ["VP8X", "ANIM", "ANMF", "ANMF"]);
  assert.deepEqual(delays, [80, 300]);
});

test("refuses anything else", () => {
  assert.throws(() => joinWebp([{ file: new Uint8Array(20), delayMs: 1 }], { width: 1, height: 1, plays: 0 }));
});
