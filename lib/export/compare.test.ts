import assert from "node:assert/strict";
import { test } from "node:test";
import { commonFrame, embedSnippet, imageAddress, sweepFrames, type EmbedOptions } from "./compare.ts";

const base: EmbedOptions = {
  before: "https://example.com/a.jpg?w=1&h=2",
  after: "/photos/b.jpg",
  labels: ["Before", "After"],
  labelsAtTop: true,
  vertical: true,
  color: "#ffffff",
  lineWidth: 4,
  round: true,
  start: 50,
  width: 800,
  height: 600,
  mode: "crop",
};

test("the snippet escapes everything the user typed", () => {
  const html = embedSnippet({
    ...base,
    before: `https://example.com/a.jpg?x="><script>alert(1)</script>&y='`,
    labels: [`"><img src=x onerror=alert(1)>`, "</style><script>x</script> & 'you'"],
    color: "red;}</style><script>",
  });
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("<img src=x"), false);
  assert.equal(html.match(/<\/style>/g)?.length, 1);
  assert.equal(html.match(/<img /g)?.length, 2);
  assert.ok(html.includes("x=&#34;&#62;&#60;script&#62;"));
  assert.ok(embedSnippet(base).includes('src="https://example.com/a.jpg?w=1&#38;h=2"'));
});

test("only addresses a page can load are accepted", () => {
  for (const bad of ["", "  ", "javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "file:///C:/a.jpg", "blob:https://x/y"]) {
    assert.equal(imageAddress(bad), null, bad);
    assert.throws(() => embedSnippet({ ...base, after: bad }));
  }
  assert.equal(imageAddress(" ../img/a b.jpg "), "../img/a b.jpg");
});

test("the inline handler stays under 1 KB and blank labels disappear", () => {
  const html = embedSnippet({ ...base, labels: ["", " "] });
  assert.ok((/oninput="([^"]*)"/.exec(html)?.[1] ?? "").length < 1024);
  assert.equal(html.includes("<b "), false);
});

test("frames share a width and pick the taller or shorter height", () => {
  const [a, b] = [{ width: 1000, height: 500 }, { width: 400, height: 400 }];
  assert.deepEqual(commonFrame(a, b, "fit"), { width: 400, height: 400 });
  assert.deepEqual(commonFrame(a, b, "crop"), { width: 400, height: 200 });
});

test("a sweep starts at nothing, ends at everything and only moves forward", () => {
  for (const easing of ["smooth", "linear", "late"] as const) {
    const frames = sweepFrames("sweep", 3, easing, 80);
    assert.equal(frames[0]?.reveal, 0);
    assert.equal(frames.at(-1)?.reveal, 1);
    assert.ok(frames.every((frame, i) => i === 0 || frame.reveal >= (frames[i - 1]?.reveal ?? 0)));
  }
  assert.deepEqual(sweepFrames("flash", 3, "linear", 80), [{ reveal: 0, ms: 1500 }, { reveal: 1, ms: 1500 }]);
});
