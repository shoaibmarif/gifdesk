import assert from "node:assert/strict";
import { test } from "node:test";
import { averageBlocks, boundsOf, hitBox, hitEllipse, hitPath, resizeBox, scalePoints, snapAngle, snapSquare, softBlur } from "./annotate.ts";

const zero = { x: 0, y: 0 };
const box = { x: 10, y: 10, width: 100, height: 50 };

test("lines snap to 15 degree steps and keep their length", () => {
  for (const degrees of [3, 20, 50, 100, -170]) {
    const angle = (degrees * Math.PI) / 180;
    const p = snapAngle(zero, { x: Math.cos(angle) * 80, y: Math.sin(angle) * 80 });
    const turned = (Math.atan2(p.y, p.x) * 180) / Math.PI / 15;
    assert.ok(Math.abs(turned - Math.round(turned)) < 1e-9);
    assert.ok(Math.abs(Math.hypot(p.x, p.y) - 80) < 1e-9);
  }
  assert.deepEqual(snapSquare(zero, { x: -30, y: 10 }), { x: -30, y: 30 });
});

test("hit testing follows the drawn shape", () => {
  assert.ok(hitPath([zero, { x: 100, y: 0 }], { x: 50, y: 4 }, 5));
  assert.ok(!hitPath([zero, { x: 100, y: 0 }], { x: 110, y: 0 }, 5));
  assert.ok(hitPath([zero], { x: 1, y: 1 }, 5));
  assert.ok(!hitBox(box, { x: 60, y: 35 }, 5, false));
  assert.ok(hitBox(box, { x: 60, y: 35 }, 5, true));
  assert.ok(hitBox(box, { x: 8, y: 35 }, 5, false));
  assert.ok(!hitEllipse(box, { x: 12, y: 12 }, 3, true));
  assert.ok(hitEllipse(box, { x: 10, y: 35 }, 3, false));
});

test("resizing keeps the opposite corner, also past it", () => {
  assert.deepEqual(resizeBox(box, 2, { x: 60, y: 30 }), { x: 10, y: 10, width: 50, height: 20 });
  assert.deepEqual(resizeBox(box, 0, { x: 130, y: 80 }), { x: 110, y: 60, width: 20, height: 20 });
  assert.deepEqual(scalePoints([{ x: 10, y: 5 }, { x: 20, y: 5 }], boundsOf([{ x: 10, y: 5 }, { x: 20, y: 5 }]), { x: 0, y: 0, width: 40, height: 9 }), [zero, { x: 40, y: 0 }]);
});

test("pixelate and blur mix the pixels they hide", () => {
  const data = new Uint8ClampedArray(8 * 4 * 4).map((_, index) => (index % 4 === 3 ? 255 : (index >> 2) % 2 ? 255 : 0));
  const blocks = averageBlocks({ data, width: 8, height: 4 }, 4);
  assert.deepEqual([blocks.width, blocks.height], [2, 1]);
  assert.deepEqual([...blocks.data], [128, 128, 128, 255, 128, 128, 128, 255]);
  const soft = softBlur({ data, width: 8, height: 4 }, 2).data;
  assert.ok(Math.abs(soft[16] - soft[20]) < 40);
  assert.equal(soft[3], 255);
});
