import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceShape, type DeviceKind } from "./devices.ts";
import { affine, cardLayout, coverTop, cropShare, mesh, scrollAt, shortAddress, tilt } from "./geometry.ts";

const box = { x: 100, y: 50, width: 800, height: 600 };
const near = (a: number, b: number, slack = 1e-6) => assert.ok(Math.abs(a - b) <= slack, `${a} is not ${b}`);

test("tilt: no angle changes nothing, an angle stays in the box and shrinks the far side", () => {
  const flat = tilt(box, 0, 0)(0.25, 1);
  near(flat.x, 300);
  near(flat.y, 650);
  const turned = tilt(box, 20, 0);
  const corners = [turned(0, 0), turned(1, 0), turned(1, 1), turned(0, 1)] as const;
  for (const { x, y } of corners) {
    assert.ok(x >= box.x - 1e-6 && x <= box.x + box.width + 1e-6);
    assert.ok(y >= box.y - 1e-6 && y <= box.y + box.height + 1e-6);
  }
  assert.ok(corners[3].y - corners[0].y > corners[2].y - corners[1].y);
});

test("tilt keeps straight lines straight", () => {
  const project = tilt(box, 15, -10);
  const [a, b, c] = [project(0, 0), project(0.3, 0.3), project(1, 1)];
  near((b.x - a.x) * (c.y - a.y), (b.y - a.y) * (c.x - a.x), 1e-6);
});

test("mesh: transforms land on the corners and stay within half a pixel inside", () => {
  const project = tilt(box, 20, 0);
  const pieces = mesh(800, 600, project);
  assert.equal(pieces.length, 512);
  const [a, b, c, d, e, f] = pieces[0]?.transform ?? affine([box, box, box], [box, box, box]);
  const [u, v] = [2 / 3 / 16, 1 / 3 / 16];
  const exact = project(u, v);
  near(a * u * 800 + c * v * 600 + e, exact.x, 0.5);
  near(b * u * 800 + d * v * 600 + f, exact.y, 0.5);
});

test("cardLayout: hugs, fits a fixed size and stops at twice the size", () => {
  const auto = cardLayout({ width: 1280, height: 800 }, { width: 1600, height: null, padding: 64, caption: 0 });
  assert.deepEqual([auto.width, auto.height, auto.card.width], [1600, 1048, 1472]);
  const square = cardLayout({ width: 1280, height: 800 }, { width: 1200, height: 1200, padding: 64, caption: 100 });
  near(square.card.width, 1072);
  near(square.top, (1200 - 670 - 100) / 2);
  const small = cardLayout({ width: 100, height: 100 }, { width: 1600, height: null, padding: 64, caption: 0 });
  assert.deepEqual([small.scale, small.width], [2, 328]);
  const tight = cardLayout({ width: 100, height: 100 }, { width: 200, height: 200, padding: 200, caption: 400 });
  assert.ok(tight.card.width > 0);
});

test("every device has its screen inside the body, upright and sideways", () => {
  for (const kind of ["phone", "tablet", "laptop", "desktop", "watch"] satisfies DeviceKind[])
    for (const cutout of ["notch", "flat"] as const)
      for (const sideways of [false, true]) {
        const { screen, body, width, height } = deviceShape(kind, cutout, sideways);
        assert.ok(screen.x > body.x && screen.y > body.y);
        assert.ok(screen.x + screen.width < body.x + body.width && screen.y + screen.height < body.y + body.height);
        assert.ok(body.x + body.width <= width && body.y + body.height <= height);
      }
  assert.equal(deviceShape("phone", "notch", true).screen.width, 860);
});

test("cover, crop, scroll and address helpers", () => {
  assert.deepEqual(coverTop(100, 400, { x: 0, y: 10, width: 200, height: 200 }), { x: 0, y: 10, width: 200, height: 800 });
  near(cropShare(100, 200, { width: 100, height: 100 }), 0.5);
  near(cropShare(200, 100, { width: 100, height: 100 }), 0.5);
  assert.deepEqual([scrollAt(0), scrollAt(0.05), scrollAt(0.5), scrollAt(1)], [0, 0, 0.5, 1]);
  assert.equal(shortAddress(" example.com "), "example.com");
  assert.equal([...shortAddress("é".repeat(81))].length, 80);
  assert.equal(shortAddress("a".repeat(80)).length, 80);
});
