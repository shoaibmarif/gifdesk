import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync, strFromU8, strToU8 } from "fflate";
import { codeRows, codeSvg, escapeXml, parseRanges, planCode } from "./render.ts";
import { cleanSettings, decodeShare, DEFAULTS, encodeShare, MAX_LINK } from "./settings.ts";
import { THEMES } from "./themes.ts";

const measure = (text: string) => text.length * 10;
const texts = (code: string, change = {}) => codeRows(code, { ...DEFAULTS, ...change }).map((row) => row.tokens.map((token) => token.text).join(""));

const light = (hex: string) =>
  [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

test("every theme colour reaches 4.5:1 on the background and on marked lines", () => {
  for (const [id, theme] of Object.entries(THEMES)) {
    for (const back of [theme.background, theme.highlight, theme.add, theme.remove]) {
      for (const [type, color] of Object.entries({ ...theme.tokens, muted: theme.muted })) {
        const [high, low] = [light(back), light(color)].sort((a, b) => b - a);
        const ratio = (high + 0.05) / (low + 0.05);
        assert.ok(ratio >= 4.5, `${id} ${type} on ${back}: ${ratio.toFixed(2)}`);
      }
    }
  }
});

test("line ranges", () => {
  assert.deepEqual(parseRanges("2, 4-6", 9), { lines: new Set([2, 4, 5, 6]), wrong: [] });
  assert.deepEqual(parseRanges("1 3 - 4,8-99", 9), { lines: new Set([1, 3, 4, 8, 9]), wrong: [] });
  assert.deepEqual(parseRanges("x, 0, 5-2, 12, 3", 9), { lines: new Set([3]), wrong: ["x", "0", "5-2", "12"] });
  assert.deepEqual(parseRanges("", 9), { lines: new Set(), wrong: [] });
});

test("tabs, trailing spaces and empty lines are kept", () => {
  assert.deepEqual(texts("a\tb  \n\n\tc", { tab: 4 }), ["a   b  ", "", "    c"]);
  assert.deepEqual(texts("\tx", { tab: 2 }), ["  x"]);
});

test("wrapping keeps every character and stays inside the column", () => {
  const code = `const words = "${"tea and cake ".repeat(12)}"; ${"x".repeat(130)}`;
  const rows = texts(code, { wrap: true, column: 40 });
  assert.equal(rows.join(""), code);
  assert.ok(rows.every((row) => row.length <= 40));
  const family = "👨‍👩‍👧";
  assert.equal(texts(family.repeat(50), { wrap: true, column: 40 })[0], family.repeat(40));
});

test("diff marks lines without upsetting the colours", () => {
  const rows = codeRows("+const a = 1\n-const b = 2\n c", { ...DEFAULTS, diff: true, language: "javascript" });
  assert.deepEqual(rows.map((row) => row.mark), ["add", "remove", undefined]);
  assert.deepEqual(rows[0].tokens.slice(0, 2), [{ type: "plain", text: "+" }, { type: "keyword", text: "const" }]);
});

test("a part keeps its real line numbers and colours", () => {
  const rows = codeRows("/* a\nb\nc */\nd", { ...DEFAULTS, highlight: "3" }, 2, 3);
  assert.deepEqual(rows.map((row) => [row.line, row.mark, row.tokens[0].type]), [[2, undefined, "comment"], [3, "highlight", "comment"]]);
});

test("SVG escapes the code and every setting", () => {
  assert.equal(escapeXml(`<a b="c">&'\0\x1b\ud800😀`), "&#60;a b=&#34;c&#34;&#62;&#38;&#39;😀");
  const settings = { ...DEFAULTS, title: "</text><script>", color: '"/><script>', lineNumbers: true, language: "html" as const };
  const svg = codeSvg(planCode(codeRows('<script>alert("&")</script>\n// چائے', settings), settings, measure));
  assert.ok(!svg.includes("<script"));
  assert.ok(svg.includes("چائے"));
  // Every tag that opens also closes, and nothing but known tags is inside.
  const open: string[] = [];
  for (const [, close, name, , self] of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:"[^"]*"|[^">])*?)(\/?)>/g)) {
    assert.match(name, /^(svg|defs|filter|feDropShadow|linearGradient|stop|rect|circle|text|tspan|g)$/);
    if (close) assert.equal(open.pop(), name);
    else if (!self) open.push(name);
  }
  assert.deepEqual(open, []);
});

test("share links bring back the same code and look", () => {
  const settings = { ...DEFAULTS, theme: "mint" as const, title: "tea.js", highlight: "2" };
  const code = 'let a = "چائے 😀";\n\tb  \n';
  assert.deepEqual(decodeShare(encodeShare(code, settings)), { code, settings });
  assert.equal(decodeShare(""), null);
  assert.equal(decodeShare("#faq"), null);
});

test("damaged, oversized and hostile links are refused or cleaned", () => {
  const pack = (value: unknown) => `#code=${btoa(strFromU8(deflateSync(strToU8(JSON.stringify(value))), true)).replaceAll("+", "-").replaceAll("/", "_")}`;
  for (const bad of ["#code=", "#code=%%%", "#code=abcd", pack({ v: 2, code: "a" }), pack({ v: 1, code: 5 }), pack(null), `#code=${"A".repeat(MAX_LINK)}`])
    assert.throws(() => decodeShare(bad), /damaged/, bad.slice(0, 40));
  assert.throws(() => decodeShare(pack({ v: 1, code: "a".repeat(5_000_000) })), /damaged/);
  let seed = 7;
  const noise = Array.from({ length: 12000 }, () => String.fromCharCode(33 + ((seed = (seed * 48271) % 2147483647) % 90))).join("");
  assert.throws(() => encodeShare(noise, DEFAULTS), /too long/);
  const wild = decodeShare(pack({ v: 1, code: "a", theme: "constructor", language: "__proto__", fontSize: 1e9, padding: "x", color: "red;x", tab: 3, bgType: "image", title: "t".repeat(999) }));
  assert.deepEqual(wild?.settings, { ...DEFAULTS, fontSize: 24, title: "t".repeat(60) });
  assert.deepEqual(cleanSettings(null), DEFAULTS);
});
