import { lzwDecode } from "./lzw.ts";

export interface GifFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Centiseconds as stored in the file. */
  delay: number;
  disposal: number;
  /** Palette index that means "leave the canvas alone", or -1. */
  transparent: number;
  /** RGB triplets. */
  palette: Uint8Array;
  indices: Uint8Array;
}

export interface Gif {
  width: number;
  height: number;
  /** How many times it plays: 0 = forever. */
  plays: number;
  frames: GifFrame[];
  /** True when the file ended early; `frames` then holds everything up to the last full frame. */
  truncated: boolean;
  comments: string[];
}

export class GifError extends Error {}

const MAX_PIXELS = 50_000_000;

export function isGif(bytes: Uint8Array): boolean {
  const sig = String.fromCharCode(...bytes.subarray(0, 6));
  return sig === "GIF87a" || sig === "GIF89a";
}

export function decodeGif(bytes: Uint8Array): Gif {
  if (!isGif(bytes)) throw new GifError("This file is not a GIF. Its first bytes do not match the GIF format.");
  if (bytes.length < 13) throw new GifError("This GIF is cut off before the first frame.");
  const u16 = (at: number) => bytes[at]! | (bytes[at + 1]! << 8);
  const width = u16(6);
  const height = u16(8);
  if (!width || !height || width * height > MAX_PIXELS) {
    throw new GifError(`This GIF says it is ${width} x ${height} px, which cannot be opened here.`);
  }
  let pos = 13;
  const flags = bytes[10]!;
  let globalPalette: Uint8Array | null = null;
  if (flags & 0x80) {
    const size = 3 * (2 << (flags & 7));
    globalPalette = bytes.slice(pos, pos + size);
    pos += size;
  }
  const gif: Gif = { width, height, plays: 1, frames: [], truncated: false, comments: [] };
  let control = { delay: 0, disposal: 0, transparent: -1 };

  const readBlocks = (): Uint8Array | null => {
    const start = pos;
    let total = 0;
    for (;;) {
      if (pos >= bytes.length) return null;
      const n = bytes[pos]!;
      pos += 1 + n;
      if (n === 0) break;
      if (pos > bytes.length) return null;
      total += n;
    }
    const out = new Uint8Array(total);
    let at = start;
    let o = 0;
    while (bytes[at]) {
      out.set(bytes.subarray(at + 1, at + 1 + bytes[at]!), o);
      o += bytes[at]!;
      at += bytes[at]! + 1;
    }
    return out;
  };

  for (;;) {
    if (pos >= bytes.length) {
      gif.truncated = true;
      break;
    }
    const block = bytes[pos++]!;
    if (block === 0x3b) break;
    if (block === 0x21) {
      const label = bytes[pos++]!;
      const data = readBlocks();
      if (!data) {
        gif.truncated = true;
        break;
      }
      if (label === 0xf9 && data.length >= 4) {
        control = {
          disposal: (data[0]! >> 2) & 7,
          delay: data[1]! | (data[2]! << 8),
          transparent: data[0]! & 1 ? data[3]! : -1,
        };
      } else if (label === 0xff && data.length >= 14) {
        const app = String.fromCharCode(...data.subarray(0, 11));
        if ((app === "NETSCAPE2.0" || app === "ANIMEXTS1.0") && data[11] === 1) {
          const n = data[12]! | (data[13]! << 8);
          gif.plays = n === 0 ? 0 : n + 1;
        }
      } else if (label === 0xfe) {
        gif.comments.push(new TextDecoder().decode(data));
      }
      continue;
    }
    if (block !== 0x2c || pos + 9 > bytes.length) {
      gif.truncated = true;
      break;
    }
    const x = u16(pos);
    const y = u16(pos + 2);
    const w = u16(pos + 4);
    const h = u16(pos + 6);
    const f = bytes[pos + 8]!;
    pos += 9;
    let palette = globalPalette;
    if (f & 0x80) {
      const size = 3 * (2 << (f & 7));
      palette = bytes.slice(pos, pos + size);
      pos += size;
    }
    const minCode = bytes[pos++]!;
    const data = readBlocks();
    if (!data || !palette || minCode < 1 || minCode > 11 || w * h > MAX_PIXELS) {
      gif.truncated = true;
      break;
    }
    const decoded = lzwDecode(data, minCode, w * h);
    if (!decoded.complete) gif.truncated = true;
    if (w && h) {
      gif.frames.push({
        x,
        y,
        width: w,
        height: h,
        ...control,
        palette,
        indices: f & 0x40 ? deinterlace(decoded.indices, w, h) : decoded.indices,
      });
    }
    control = { delay: 0, disposal: 0, transparent: -1 };
  }
  if (!gif.frames.length) throw new GifError("This GIF has no readable frames. The file may be damaged.");
  return gif;
}

function deinterlace(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(src.length);
  let row = 0;
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]] as const) {
    for (let y = start; y < h; y += step) out.set(src.subarray(row * w, (row++ + 1) * w), y * w);
  }
  return out;
}

/** Delay a browser really uses: 0 and 1 cs are treated as 10 cs. */
export const shownDelay = (cs: number) => (cs < 2 ? 10 : cs);

/** Only the pixels stored for this frame, as RGBA. */
export function rawFrame(frame: GifFrame): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(frame.width * frame.height * 4);
  for (let i = 0; i < frame.indices.length; i++) {
    const c = frame.indices[i]!;
    if (c === frame.transparent) continue;
    out[i * 4] = frame.palette[c * 3] ?? 0;
    out[i * 4 + 1] = frame.palette[c * 3 + 1] ?? 0;
    out[i * 4 + 2] = frame.palette[c * 3 + 2] ?? 0;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Yields the full canvas as seen for each frame. The buffer is reused: copy it to keep it. */
export function* compositeFrames(gif: Gif): Generator<Uint8ClampedArray<ArrayBuffer>> {
  const { width, height } = gif;
  const canvas = new Uint8ClampedArray(width * height * 4);
  for (const frame of gif.frames) {
    const saved = frame.disposal === 3 ? canvas.slice() : null;
    const right = Math.min(width, frame.x + frame.width);
    const bottom = Math.min(height, frame.y + frame.height);
    for (let y = frame.y; y < bottom; y++) {
      let s = (y - frame.y) * frame.width;
      let d = (y * width + frame.x) * 4;
      for (let x = frame.x; x < right; x++, s++, d += 4) {
        const c = frame.indices[s]!;
        if (c === frame.transparent) continue;
        canvas[d] = frame.palette[c * 3] ?? 0;
        canvas[d + 1] = frame.palette[c * 3 + 1] ?? 0;
        canvas[d + 2] = frame.palette[c * 3 + 2] ?? 0;
        canvas[d + 3] = 255;
      }
    }
    yield canvas;
    if (saved) canvas.set(saved);
    else if (frame.disposal === 2) {
      for (let y = frame.y; y < bottom; y++) canvas.fill(0, (y * width + frame.x) * 4, (y * width + right) * 4);
    }
  }
}
