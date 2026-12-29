import { compositeFrames, shownDelay, type Gif } from "./decode.ts";

const DIGIT = /\p{Nd}/u;
const digitValue = (char: string) => {
  // Every script keeps its digits 0 to 9 in one unbroken run, so the distance to the start is the value.
  let steps = 0;
  const code = char.codePointAt(0) ?? 0;
  while (DIGIT.test(String.fromCodePoint(code - steps - 1))) steps++;
  return steps % 10;
};

/** "1-10, 15" in any script's digits becomes sorted zero-based indexes. Throws a message fit for the user. */
export function parseRange(text: string, count: number): number[] {
  const plain = [...text]
    .map((char) => (DIGIT.test(char) ? digitValue(char) : char))
    .join("")
    .replace(/\s*(?:[-\u2010-\u2015\u2212~\u301c\uff5e\uff0d]|\bto\b)\s*/gi, "-");
  const picked = new Set<number>();
  for (const part of plain.split(/[\s,;\u060c\u061b\u3001\uff0c\uff1b]+/).filter(Boolean)) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!match) throw new Error(`"${part}" is not a frame number or a range. Write something like 1-10, 15.`);
    const ends = [Number(match[1]), Number(match[2] ?? match[1])];
    const [from, to] = [Math.min(...ends), Math.max(...ends)];
    if (from < 1 || to > count) throw new Error(`Frame numbers here go from 1 to ${count}. "${part}" is outside that.`);
    for (let n = from; n <= to; n++) picked.add(n - 1);
  }
  return [...picked].sort((a, b) => a - b);
}

/** Where each cell sits on a sprite sheet filled row by row. */
export function spriteLayout(count: number, columns: number, width: number, height: number) {
  const cols = Math.max(1, Math.min(columns, count));
  const rows = Math.ceil(count / cols);
  const cells = Array.from({ length: count }, (_, i) => ({ x: (i % cols) * width, y: Math.floor(i / cols) * height, w: width, h: height }));
  return { cols, rows, width: cols * width, height: rows * height, cells };
}

/** `frames` are zero-based source indexes; `delays` are in milliseconds, in the same order. */
export function spriteJson(image: string, layout: ReturnType<typeof spriteLayout>, frames: number[], delays: number[]) {
  return {
    frames: layout.cells.map((frame, i) => ({ sourceFrame: (frames[i] ?? 0) + 1, frame, duration: delays[i] ?? 0 })),
    meta: { image, columns: layout.cols, rows: layout.rows, size: { w: layout.width, h: layout.height } },
  };
}

export const delaysMs = (gif: Gif) => gif.frames.map((frame) => shownDelay(frame.delay) * 10);

/** Steps through a GIF by time while keeping only one full frame in memory. */
export function framePlayer(gif: Gif) {
  let total = 0;
  const ends = delaysMs(gif).map((ms) => (total += ms));
  let source = compositeFrames(gif);
  let index = -1;
  return {
    total,
    /** The full frame at this moment (the buffer is reused), or null when it is the one given last time. */
    at(ms: number): Uint8ClampedArray<ArrayBuffer> | null {
      const time = ((ms % total) + total) % total;
      const wanted = ends.findIndex((end) => time < end);
      if (wanted === index) return null;
      if (wanted < index) {
        source = compositeFrames(gif);
        index = -1;
      }
      let pixels: Uint8ClampedArray<ArrayBuffer> | null = null;
      while (index < wanted) {
        const next = source.next();
        if (next.done) return pixels;
        pixels = next.value;
        index++;
      }
      return pixels;
    },
  };
}

const LOOP_BLOCK = [0x21, 0xff, 0x0b, ...new TextEncoder().encode("NETSCAPE2.0"), 0x03, 0x01];

/** Puts comments back into a file made by our encoder, or takes its loop block out so it plays once. */
export function editBlocks(bytes: Uint8Array<ArrayBuffer>, comments: string[], keepLoop: boolean): Uint8Array<ArrayBuffer> {
  let out = [bytes];
  if (!keepLoop) {
    const at = bytes.findIndex((_, i) => LOOP_BLOCK.every((value, n) => bytes[i + n] === value));
    // The block ends with two count bytes and a zero.
    if (at >= 0) out = [bytes.slice(0, at), bytes.slice(at + LOOP_BLOCK.length + 3)];
  }
  if (comments.length) {
    const last = out.pop() ?? bytes;
    out.push(last.slice(0, -1));
    for (const comment of comments) {
      const text = new TextEncoder().encode(comment);
      out.push(Uint8Array.of(0x21, 0xfe));
      for (let i = 0; i < text.length; i += 255) {
        const part = text.slice(i, i + 255);
        out.push(Uint8Array.of(part.length), part);
      }
      out.push(Uint8Array.of(0));
    }
    out.push(Uint8Array.of(0x3b));
  }
  const joined = new Uint8Array(out.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of out) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

/** When to show what in a video: the GIF's own delays, or an even 30 pictures a second. */
export function videoSteps(gif: Gif, resample: boolean): { at: number; ms: number }[] {
  let at = 0;
  const own = delaysMs(gif).map((ms) => ({ at: (at += ms) - ms, ms }));
  if (!resample) return own;
  const count = Math.max(1, Math.round((at * 30) / 1000));
  return Array.from({ length: count }, (_, i) => ({ at: Math.min(at - 1, (i * 1000) / 30), ms: 1000 / 30 }));
}
