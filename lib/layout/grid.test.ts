import assert from "node:assert/strict";
import { test } from "node:test";
import { gridSize, gridTiles, thumbCrop, type GridSpec } from "./grid.ts";

const spec: GridSpec = { columns: 3, rows: 3, tileW: 1080, tileH: 1350, gutter: 0, order: "grid" };

test("grid tiles are posted in reverse reading order", () => {
  const tiles = gridTiles(spec);
  assert.equal(tiles.length, 9);
  assert.deepEqual(tiles[0], { column: 2, row: 2, x: 2160, y: 2700, post: 1, name: "01-post-first" });
  assert.deepEqual(tiles[8], { column: 0, row: 0, x: 0, y: 0, post: 9, name: "09-post-last" });
  assert.equal(tiles[2]?.name, "03-post-next");
  assert.deepEqual(gridSize(spec), { width: 3240, height: 4050 });
});

test("file names sort in upload order past nine tiles", () => {
  const names = gridTiles({ ...spec, rows: 5 }).map((tile) => tile.name);
  assert.deepEqual([...names].sort(), names);
});

test("a gutter drops pixels between tiles and never changes the tile size", () => {
  const gutter = { ...spec, rows: 2, gutter: 6 };
  assert.deepEqual(gridSize(gutter), { width: 3252, height: 2706 });
  assert.deepEqual(gridTiles(gutter).map(({ x, y }) => [x, y]).reverse(), [
    [0, 0], [1086, 0], [2172, 0], [0, 1356], [1086, 1356], [2172, 1356],
  ]);
});

test("carousel slides run in reading order", () => {
  const slides = gridTiles({ ...spec, columns: 10, rows: 1, order: "carousel" });
  assert.deepEqual([slides[0]?.x, slides[0]?.name, slides[9]?.x, slides[9]?.name], [0, "01-slide", 9720, "10-slide"]);
});

test("thumbnail crop is centred", () => {
  assert.deepEqual(thumbCrop(1080, 1350, 3 / 4), { x: 33.75, y: 0, width: 1012.5, height: 1350 });
  assert.deepEqual(thumbCrop(1080, 1350, 1), { x: 0, y: 135, width: 1080, height: 1080 });
  assert.deepEqual(thumbCrop(1080, 1440, 3 / 4), { x: 0, y: 0, width: 1080, height: 1440 });
});
