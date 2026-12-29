import assert from "node:assert/strict";
import { test } from "node:test";
import { addPhotos, collageRects, newCell, newCollage, parseProject } from "./collage.ts";

const isSample = (id: string) => id.startsWith("sample");
const start = () => ({ ...newCollage(), cells: ["sample0", "sample1", "sample2", "sample3"].map((id) => newCell(id)) });

test("the first photos replace the samples and pick a layout for their number", () => {
  const doc = addPhotos(start(), ["a", "b", "c"], isSample);
  assert.deepEqual(doc.cells.map((c) => c.image), ["a", "b", "c"]);
  assert.equal(collageRects(doc).cells.length, 3);
  const more = addPhotos(doc, ["d"], isSample);
  assert.equal(collageRects(more).cells.length, 4);
});

test("a chosen layout is kept and photos fill its empty cells", () => {
  const doc = addPhotos({ ...start(), picked: true }, ["a"], isSample, 2);
  assert.deepEqual(doc.cells.map((c) => c.image), [null, null, "a", null]);
  assert.deepEqual(addPhotos(doc, ["b", "c"], isSample).cells.map((c) => c.image), ["b", "c", "a", null]);
});

test("a caption takes its room from the photos", () => {
  const doc = { ...start(), caption: { text: "Eid Mubarak", size: 50, pos: "top" as const, color: "#000000" } };
  assert.equal(collageRects(doc).cells[0]?.y, 98);
});

test("a project survives saving, and hostile values are refused or clamped", () => {
  const doc = { ...start(), gap: 20 };
  const saved = parseProject(JSON.stringify({ app: "gifdesk-collage", doc, images: [{ id: "sample0", name: "x", data: "data:image/png;base64,AAAA" }] }));
  assert.equal(saved.doc.gap, 20);
  assert.equal(saved.doc.cells[0]?.image, "sample0");
  assert.equal(saved.doc.cells[1]?.image, null);
  const wild = parseProject(JSON.stringify({ app: "gifdesk-collage", doc: { ...doc, width: 1e9, bg: { type: "solid", color: "url(x)" } }, images: [{ id: "a", data: "https://x.test/a.png" }] }));
  assert.equal(wild.doc.width, 8000);
  assert.equal(wild.doc.bg.color, "#e5e5e5");
  assert.equal(wild.images.length, 0);
  assert.throws(() => parseProject("{}"));
  assert.throws(() => parseProject("nope"));
});
