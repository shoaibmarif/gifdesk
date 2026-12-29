import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeGif } from "./decode.ts";
import { ENCODE_DEFAULTS, GifEncoder } from "./encode.ts";
import { editBlocks, framePlayer, parseRange, spriteJson, spriteLayout, videoSteps } from "./frames.ts";

test("ranges work in any script's digits", () => {
  assert.deepEqual(parseRange("1-3, 5", 9), [0, 1, 2, 4]);
  assert.deepEqual(parseRange("3 to 1; 2", 9), [0, 1, 2]);
  assert.deepEqual(parseRange("١-٣، ٥", 9), [0, 1, 2, 4]);
  assert.deepEqual(parseRange("१\u2013३, ९", 9), [0, 1, 2, 8]);
  assert.deepEqual(parseRange("１０", 10), [9]);
  assert.deepEqual(parseRange(" ", 9), []);
  assert.throws(() => parseRange("8-12", 9), /1 to 9/);
  assert.throws(() => parseRange("0", 9), /1 to 9/);
  assert.throws(() => parseRange("a", 9), /not a frame number/);
});

test("sprite sheet fills row by row", () => {
  const layout = spriteLayout(5, 2, 10, 20);
  assert.deepEqual([layout.rows, layout.width, layout.height], [3, 20, 60]);
  assert.deepEqual(layout.cells[3], { x: 10, y: 20, w: 10, h: 20 });
  assert.equal(spriteLayout(3, 20, 10, 10).width, 30);
  const json = spriteJson("a.png", layout, [0, 2, 4, 6, 8], [50, 50, 50, 50, 90]);
  assert.deepEqual(json.frames[4], { sourceFrame: 9, frame: { x: 0, y: 40, w: 10, h: 20 }, duration: 90 });
});

test("player seeks both ways, and block edits leave a readable file", () => {
  const encoder = new GifEncoder({ ...ENCODE_DEFAULTS, width: 2, height: 1 });
  for (const red of [255, 0]) encoder.addFrame(new Uint8ClampedArray([red, 0, 0, 255, red, 0, 0, 255]), 10);
  const bytes = encoder.finish();
  const player = framePlayer(decodeGif(bytes));
  assert.deepEqual(videoSteps(decodeGif(bytes), false), [{ at: 0, ms: 100 }, { at: 100, ms: 100 }]);
  assert.equal(videoSteps(decodeGif(bytes), true).length, 6);
  assert.equal(player.total, 200);
  assert.equal(player.at(150)?.[0], 0);
  assert.equal(player.at(199), null);
  assert.equal(player.at(200)?.[0], 255);

  const edited = decodeGif(editBlocks(bytes, ["a".repeat(300)], false));
  assert.deepEqual([edited.plays, edited.frames.length, edited.truncated], [1, 2, false]);
  assert.equal(edited.comments.join(""), "a".repeat(300));
});
