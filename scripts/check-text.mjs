// Fails when site text holds a long dash or a phrase the content rules ban. Run: node scripts/check-text.mjs
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const BANNED =
  /[\u2013\u2014]|\bdelve|in today.s (digital age|fast-paced world)|\bunlock\b|\bunleash|\bseamless|game-changer|\belevate\b|\brobust\b|navigate the world of|a testament to|it.s important to note|in conclusion|whether you.re an? |look no further|the ultimate guide|\bembark\b/i;

const files = ["app", "components", "content", "lib/data"].flatMap((dir) =>
  readdirSync(dir, { recursive: true }).map((name) => join(dir, String(name))),
);
let bad = 0;
for (const file of [...files, "site.config.ts"].filter((name) => /\.tsx?$/.test(name))) {
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    const hit = line.match(BANNED);
    if (!hit) return;
    bad += 1;
    console.error(`${file}:${i + 1} "${hit[0]}" in: ${line.trim().slice(0, 100)}`);
  });
}
if (bad) process.exit(1);
console.log("Text check passed.");
