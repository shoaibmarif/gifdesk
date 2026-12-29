import assert from "node:assert/strict";
import { test } from "node:test";
import { autoTemplate, coverFit, layoutRects, moveDivider, PLACED, TEMPLATES, type Split } from "./layout.ts";

test("every template tiles odd canvas sizes exactly, with no seam or overlap", () => {
  for (const template of TEMPLATES) {
    for (const [w, h] of [[1080, 1080], [1001, 777], [333, 1919]] as const) {
      const cover = new Uint8Array(w * h);
      const { cells } = layoutRects(template.tree, w, h, 0, 0);
      assert.equal(cells.length, template.count);
      for (const c of cells) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) cover[y * w + x]!++;
      assert.ok(cover.every((n) => n === 1), `${template.id} ${w}x${h}`);
    }
  }
});

test("gap and border are exact", () => {
  const { cells } = layoutRects(autoTemplate(9).tree, 1080, 1080, 8, 20);
  assert.equal(cells[0]!.x, 20);
  assert.equal(cells[1]!.x - (cells[0]!.x + cells[0]!.w), 8);
  assert.equal(cells[8]!.x + cells[8]!.w, 1060);
});

test("template ids are unique and automatic layouts hold up to 20 photos", () => {
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
  for (let n = 1; n <= 20; n++) assert.equal(autoTemplate(n).count, n);
});

test("dividers move and stop before a cell disappears", () => {
  const tree: Split = { dir: "row", weights: [1, 1], items: [null, null] };
  assert.deepEqual(moveDivider(tree, [], 0, 0.25).weights, [1.5, 0.5]);
  const [a, b] = moveDivider(tree, [], 0, 9).weights;
  assert.ok(b! > 0.1 && Math.abs(a! + b! - 2) < 1e-9);
});

test("cover fit always fills the cell", () => {
  for (const rotate of [0, 90] as const) {
    const fit = coverFit(400, 300, { w: 200, h: 500 }, { ...PLACED, rotate, panX: 1, panY: -1 });
    assert.ok(fit.x <= 1e-9 && fit.y <= 1e-9 && fit.x + fit.w >= 200 - 1e-9 && fit.y + fit.h >= 500 - 1e-9);
  }
});
