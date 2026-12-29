import assert from "node:assert/strict";
import { test } from "node:test";
import { boomerangOf, inRange, moveTrim, parseDelays, planClip, planFades, totalSeconds } from "./timeline.ts";

const base = { start: 1, end: 2, fps: 10, speed: 1, reverse: false, boomerang: false };
const times = (options: Partial<typeof base>) => planClip({ ...base, ...options }).map((f) => Number(f.time.toFixed(3)));

test("frames sit at start + i / fps and never reach the end", () => {
  assert.deepEqual(times({}), [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9]);
  assert.equal(planClip({ ...base, end: 6, fps: 12 }).length, 60);
  assert.equal(planClip({ ...base, fps: 12 })[0]?.delay, 8);
  assert.equal(planClip({ ...base, end: base.start + 5, fps: 12 }).reduce((sum, f) => sum + f.delay, 0), 500);
  assert.equal(planClip({ ...base, end: 1.1, fps: 5 }).length, 1);
  assert.deepEqual(planClip({ ...base, end: 1 }), []);
});

test("speed changes how many frames are read, not the frame rate", () => {
  assert.deepEqual(times({ speed: 2 }), [1, 1.2, 1.4, 1.6, 1.8]);
  assert.equal(times({ speed: 0.5 }).length, 20);
});

test("reverse and boomerang", () => {
  assert.deepEqual(times({ end: 1.3, reverse: true }), [1.2, 1.1, 1]);
  assert.deepEqual(times({ end: 1.4, boomerang: true }), [1, 1.1, 1.2, 1.3, 1.2, 1.1]);
  assert.deepEqual(boomerangOf([1]), [1]);
  assert.deepEqual(boomerangOf([1, 2]), [1, 2]);
});

test("delay lists", () => {
  assert.deepEqual(parseDelays(""), []);
  assert.deepEqual(parseDelays("0.1, ,1"), [10, null, 100]);
  assert.equal(parseDelays("0.1, x"), null);
  assert.equal(parseDelays("0.01"), null);
  assert.equal(parseDelays("11"), null);
  const plan = planClip({ ...base, delays: [50, null] });
  assert.deepEqual(plan.slice(0, 3).map((f) => f.delay), [50, 10, 10]);
  assert.equal(totalSeconds(plan), 1.4);
});

test("trim handles push each other and stay inside 30 seconds", () => {
  assert.deepEqual(moveTrim({ start: 0, end: 5 }, "start", 300, 600), { start: 300, end: 305 });
  assert.deepEqual(moveTrim({ start: 300, end: 305 }, "end", 100, 600), { start: 95, end: 100 });
  assert.deepEqual(moveTrim({ start: 0, end: 5 }, "end", 50, 600), { start: 20, end: 50 });
  assert.deepEqual(moveTrim({ start: 40, end: 50 }, "start", 0, 600), { start: 0, end: 30 });
  assert.deepEqual(moveTrim({ start: 0, end: 5 }, "start", 99, 6.27), { start: 6.1, end: 6.2 });
  assert.deepEqual(moveTrim({ start: 0, end: 5 }, "end", -4, 6), { start: 0, end: 0.1 });
});

test("fades go between frames and back to the first only when looping", () => {
  assert.equal(planFades([50, 50, 50], 2, true).length, 9);
  assert.equal(planFades([50, 50, 50], 2, false).length, 7);
  assert.equal(planFades([50], 4, true).length, 1);
  const first = planFades([50, 80], 3, false);
  assert.deepEqual(first.map((s) => s.mix), [0, 0.25, 0.5, 0.75, 0]);
  assert.deepEqual(first[1], { frame: 0, next: 1, mix: 0.25, delay: 5 });
});

test("frame ranges count from 1", () => {
  assert.deepEqual([0, 1, 2, 3].filter((i) => inRange(i, 2, 3)), [1, 2]);
  assert.ok(inRange(1, 3, 2));
});
