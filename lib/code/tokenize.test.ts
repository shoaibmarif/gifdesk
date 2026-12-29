import assert from "node:assert/strict";
import { test } from "node:test";
import { detectLanguage, LANGUAGES, tokenize, type LanguageId, type TokenType } from "./tokenize.ts";

const SAMPLES: Record<LanguageId, string> = {
  javascript: 'const total = items.reduce((sum, item) => sum + item.price, 0);\nconsole.log("Total", total); // done',
  typescript: "interface Tea {\n  name: string;\n  cups: number;\n}\nexport const brew = (tea: Tea): string => `${tea.name} x${tea.cups}`;",
  python: '@cache\ndef greet(name):\n    """Say hello."""\n    if name:\n        return f"Hello {name}"  # polite\n    return None',
  html: '<!doctype html>\n<p class="note">Tea &amp; cake</p>\n<style>p { color: red; }</style>\n<script>let a = "x";</script>',
  css: ".card:hover {\n  color: #ff4d7a;\n  margin: 0 8px;\n}\n@media (min-width: 600px) { #add { top: 5%; } }",
  json: '{\n  "name": "desk",\n  "ready": true,\n  "size": [1, 2.5e3]\n}',
  sql: "SELECT name, count(*) FROM orders -- all\nWHERE city = 'Lahore''s' GROUP BY name;",
  bash: '#!/bin/bash\nfor file in *.png; do\n  echo "Saving ${file}" # say so\n  cp -r "$file" out/\ndone',
  go: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tcups := `two`\n\tfmt.Println(cups)\n}',
  rust: "fn longest<'a>(a: &'a str) -> char {\n    let mut last = 'x';\n    println!(r#\"a \"quoted\" word\"#);\n    last\n}",
  java: 'public class Main {\n  @Override\n  public static void main(String[] args) {\n    System.out.println("Hi");\n  }\n}',
  php: '<h1>Hi</h1>\n<?php\n$name = "Sana";\necho $name; # print\n?>\n<p>Bye</p>',
  c: '#include <stdio.h>\n\nint main(void) {\n  char *name = "x";\n  printf("%s\\n", name);\n  return 0;\n}',
  csharp: 'using System;\nnamespace Desk;\npublic class Tea {\n  public string Name { get; set; }\n  string Path = @"C:\\tea ""hot""";\n}',
};
const ids = Object.keys(LANGUAGES) as LanguageId[];
const join = (code: string, language: LanguageId) => tokenize(code, language).map((token) => token.text).join("");
const has = (code: string, language: LanguageId, type: TokenType, text: string) =>
  assert.ok(
    tokenize(code, language).some((token) => token.type === type && token.text === text),
    `${language}: no ${type} ${JSON.stringify(text)} in ${JSON.stringify(tokenize(code, language))}`,
  );

test("joined tokens equal the input, for every cut-off point in every language", () => {
  for (const id of ids) {
    for (let end = 0; end <= SAMPLES[id].length; end++) assert.equal(join(SAMPLES[id].slice(0, end), id), SAMPLES[id].slice(0, end));
    for (const other of ids) assert.equal(join(SAMPLES[other], id), SAMPLES[other]);
  }
});

test("joined tokens equal random junk input", () => {
  const bits = ["`", "${", "}", "{", '"', "'", '"""', "\\", "/*", "*/", "//", "#", "<", ">", "<!--", "<script>", "</script>", "<?php", "?>", "\n", "\t", "  ", "a", "R", "9", "r#", "@", "$", "&amp;", "é", "چائے", "😀", "\ud800", "\0", "\r\n"];
  let seed = 7;
  for (let round = 0; round < 3000; round++) {
    let code = "";
    for (let n = 0; n < 14; n++) code += bits[(seed = (seed * 48271) % 2147483647) % bits.length];
    for (const id of ids) assert.equal(join(code, id), code);
  }
});

test("each sample is detected as its own language", () => {
  for (const id of ids) assert.equal(detectLanguage(SAMPLES[id]), id);
  assert.equal(detectLanguage("hello"), "javascript");
});

test("strings, comments and keywords get the right colour", () => {
  has(SAMPLES.javascript, "javascript", "comment", "// done");
  has('a = "say \\"hi\\"" + 1', "javascript", "string", '"say \\"hi\\""');
  has(SAMPLES.python, "python", "string", '"""Say hello."""');
  has(SAMPLES.python, "python", "string", 'f"Hello {name}"');
  has(SAMPLES.sql, "sql", "string", "'Lahore''s'");
  has(SAMPLES.sql, "sql", "comment", "-- all");
  has(SAMPLES.bash, "bash", "comment", "# say so");
  has("echo a#b", "bash", "keyword", "echo");
  has(SAMPLES.go, "go", "string", "`two`");
  has(SAMPLES.rust, "rust", "type", "'a");
  has(SAMPLES.rust, "rust", "string", "'x'");
  has(SAMPLES.rust, "rust", "string", 'r#"a "quoted" word"#');
  has(SAMPLES.csharp, "csharp", "string", '@"C:\\tea ""hot"""');
  has(SAMPLES.c, "c", "string", "<stdio.h>");
  has(SAMPLES.json, "json", "name", '"name"');
  has(SAMPLES.json, "json", "string", '"desk"');
  has(SAMPLES.css, "css", "number", "#ff4d7a");
  has(SAMPLES.css, "css", "type", "#add");
  has(SAMPLES.css, "css", "name", "color");
  has(SAMPLES.html, "html", "string", '"note"');
  has(SAMPLES.html, "html", "string", '"x"');
  has(SAMPLES.php, "php", "name", "$name");
  has(SAMPLES.php, "php", "keyword", "<p");
  has("let x = a / b / c;", "javascript", "plain", " a ");
  has("x = /[/]+/g.test(y)", "javascript", "string", "/[/]+/g");
});

test("template literals nest, and code after them is code again", () => {
  const code = "`a ${b({ c: `d ${1} e` })} f`; const g = 2";
  has(code, "javascript", "string", "d ");
  has(code, "javascript", "string", " e");
  has(code, "javascript", "string", " f");
  has(code, "javascript", "name", "b");
  has(code, "javascript", "keyword", "const");
});

test("unterminated strings stop at the line end, comments and templates run on", () => {
  has('x = "open\nreturn 1', "javascript", "string", '"open');
  has('x = "open\nreturn 1', "javascript", "keyword", "return");
  has("/* open\nreturn", "java", "comment", "/* open\nreturn");
  has("'''open\nreturn", "python", "string", "'''open\nreturn");
  has("`open\nreturn", "typescript", "string", "open\nreturn");
});

test("hostile input stays fast", () => {
  const started = performance.now();
  for (const bit of ["`${", "/*", '"\\', "<a ", "a:", "[", "'''", "/[", "{a:", "#"]) for (const id of ids) tokenize(bit.repeat(8000), id);
  for (const open of ["\"", "'", "`", "/*", "r#\"", "@\"", "<!--", "'''", "/", "// "]) for (const id of ids) assert.equal(join(open + "a \\n".repeat(25_000), id).length, open.length + 100_000);
  for (const bit of ["select ", "{", "<", "a{", "class a"]) detectLanguage(bit.repeat(8000));
  const spent = performance.now() - started;
  assert.ok(spent < 8000, `${Math.round(spent)} ms`);
});
