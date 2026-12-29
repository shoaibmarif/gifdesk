import { graphemes } from "../graphemes.ts";

type Measure = (text: string) => number;

// Scripts written without spaces: a line may break between any two words.
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const CLOSING = /^[\p{Pe}\p{Pf}\p{Po}\p{Pd}\p{M}ー]/u;
const OPENING = /[\p{Ps}\p{Pi}]$/u;

/** Pieces that must stay on one line, each with the spaces that follow it. */
function pieces(text: string): string[] {
  if (!("Segmenter" in Intl)) return text.match(/\S+\s*|\s+/g) ?? [];
  const out: string[] = [];
  let last = "";
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) {
    const space = /^\s/.test(segment);
    const breaks = /\s$/.test(last) ? !space : !space && (NO_SPACES.test(last) || NO_SPACES.test(segment)) && !CLOSING.test(segment) && !OPENING.test(last);
    if (!out.length || breaks) out.push(segment);
    else out[out.length - 1] += segment;
    last = segment;
  }
  return out;
}

/** Breaks text into lines no wider than `maxWidth`. Line breaks typed by the user are kept. */
export function wrapLines(text: string, maxWidth: number, measure: Measure): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const piece of pieces(paragraph)) {
      if (measure((line + piece).trimEnd()) <= maxWidth) {
        line += piece;
        continue;
      }
      if (line) lines.push(line);
      line = piece;
      if (measure(piece.trimEnd()) <= maxWidth) continue;
      // One word wider than the line, such as a long web address.
      line = "";
      for (const letter of graphemes(piece)) {
        if (line && measure((line + letter).trimEnd()) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    return [...lines, line].map((each) => each.trimEnd());
  });
}

/** Keeps the first `max` lines and makes room on the last one for `suffix`, the way a feed cuts a caption. */
export function cutLines(lines: string[], max: number, maxWidth: number, measure: Measure, suffix: string): { lines: string[]; cut: boolean } {
  if (lines.length <= max) return { lines, cut: false };
  const kept = lines.slice(0, max);
  const letters = graphemes(kept[max - 1]);
  while (letters.length && measure(letters.join("").trimEnd() + suffix) > maxWidth) letters.pop();
  kept[max - 1] = letters.join("").replace(/[\s.,:;،۔]+$/u, "");
  return { lines: kept, cut: true };
}
