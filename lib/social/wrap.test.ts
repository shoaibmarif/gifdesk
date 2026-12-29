import assert from "node:assert/strict";
import { test } from "node:test";
import { graphemes } from "../graphemes.ts";
import { cutLines, wrapLines } from "./wrap.ts";

const measure = (text: string) => graphemes(text).length;
const wrap = (text: string, width: number) => wrapLines(text, width, measure);

test("breaks at spaces and keeps typed line breaks", () => {
  assert.deepEqual(wrap("fresh tea, every day", 10), ["fresh tea,", "every day"]);
  assert.deepEqual(wrap("a\n\nb", 10), ["a", "", "b"]);
  assert.deepEqual(wrap("", 10), [""]);
  assert.deepEqual(wrap("well-known (tea) don't", 11), ["well-known", "(tea) don't"]);
});

test("splits only words that are wider than a line, never inside an emoji", () => {
  assert.deepEqual(wrap("see abcdefghij", 5), ["see", "abcde", "fghij"]);
  const family = "👨‍👩‍👧";
  assert.deepEqual(wrap(family.repeat(5), 2), [family.repeat(2), family.repeat(2), family]);
});

test("Urdu keeps its words and Japanese and Thai break without spaces", () => {
  const urdu = "آج کی تازہ چائے سب کے لیے";
  const lines = wrap(urdu, 10);
  assert.ok(lines.every((line) => measure(line) <= 10));
  assert.equal(lines.join(" "), urdu);
  for (const text of ["今日は新しいお茶があります。ぜひ来てください。", "วันนี้มีชาใหม่มาลองได้เลย"]) {
    const rows = wrap(text, 8);
    assert.equal(rows.join(""), text);
    assert.ok(rows.length > 1 && rows.every((row) => measure(row) <= 8 && !/^[。、]/.test(row)));
  }
});

test("cutting leaves room for the suffix", () => {
  assert.deepEqual(cutLines(["one", "two"], 2, 10, measure, "... more"), { lines: ["one", "two"], cut: false });
  assert.deepEqual(cutLines(["one", "two three", "x"], 2, 10, measure, "... more"), { lines: ["one", "tw"], cut: true });
  assert.deepEqual(cutLines(["one.", "x"], 1, 20, measure, "... more"), { lines: ["one"], cut: true });
});
