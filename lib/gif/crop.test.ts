import assert from "node:assert/strict";
import { test } from "node:test";
import { fitCrop, NO_CROP, startCrop } from "./crop.ts";

test("a fixed shape keeps its ratio in pixels and stays inside", () => {
  const square = startCrop("1:1", 1600, 900);
  assert.equal(Math.round(square.width * 1600), 900);
  assert.equal(square.height, 1);
  const tall = startCrop("16:9", 900, 1600);
  assert.equal(tall.width, 1);
  assert.equal(Math.round(tall.height * 1600), 506);
  const pushed = fitCrop({ ...square, x: 5, y: -3, width: 0.25 }, 1600, 900);
  assert.equal(pushed.x, 0.75);
  assert.equal(pushed.y, 0);
  assert.equal(Math.round(pushed.height * 900), 400);
});

test("free crop has a smallest size and none is the whole picture", () => {
  assert.equal(fitCrop({ ratio: "free", x: 0, y: 0, width: 0, height: 2 }, 100, 100).width, 0.05);
  assert.deepEqual(fitCrop({ ...NO_CROP, width: 0.3 }, 100, 100), NO_CROP);
});
