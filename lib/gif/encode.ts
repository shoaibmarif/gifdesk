import { lzwEncode } from "./lzw.ts";
import { mapPixels, medianCut, type Dither } from "./quantize.ts";

export interface EncodeOptions {
  width: number;
  height: number;
  /** 2..256 */
  colors: number;
  dither: Dither;
  /** 0 = forever, 1 = once, n = n times. */
  plays: number;
  /** Store only changed pixels per frame. Ignored when `transparent` is set. */
  differencing: boolean;
  /** 0..100 */
  lossy: number;
  /** Keep see-through pixels see-through. Otherwise frames must be opaque. */
  transparent: boolean;
  /** Pixels to build one shared palette from. Leave out for a palette per frame. */
  sample?: Uint8ClampedArray;
}

export const ENCODE_DEFAULTS = {
  colors: 256,
  dither: "floyd",
  plays: 0,
  differencing: true,
  lossy: 0,
  transparent: false,
} as const satisfies Partial<EncodeOptions>;

/** Streaming GIF89a writer: add frames one at a time, so a long clip is never held in memory. */
export class GifEncoder {
  private chunks: Uint8Array[] = [];
  private reference: Uint8ClampedArray | null = null;
  private shared: Uint8Array | null;
  private opts: EncodeOptions;
  size = 0;

  constructor(opts: EncodeOptions) {
    const colors = Math.max(2, Math.min(256, Math.round(opts.colors)));
    this.opts = { ...opts, colors };
    this.shared = opts.sample ? medianCut([opts.sample], colors - 1) : null;
    const head = [71, 73, 70, 56, 57, 97, ...u16(opts.width), ...u16(opts.height)];
    if (this.shared) {
      const bits = paletteBits(this.shared.length / 3 + 1);
      head.push(0xf0 | (bits - 1), 0, 0);
      this.push(new Uint8Array(head));
      this.push(padPalette(this.shared, bits));
    } else {
      head.push(0x70, 0, 0);
      this.push(new Uint8Array(head));
    }
    if (opts.plays !== 1) {
      const n = opts.plays === 0 ? 0 : opts.plays - 1;
      this.push(new Uint8Array([0x21, 0xff, 11, ...ascii("NETSCAPE2.0"), 3, 1, ...u16(n), 0]));
    }
  }

  private push(bytes: Uint8Array) {
    this.chunks.push(bytes);
    this.size += bytes.length;
  }

  /** `delay` in centiseconds. */
  addFrame(px: Uint8ClampedArray, delay: number) {
    const { width, height, transparent } = this.opts;
    if (px.length !== width * height * 4) throw new Error("Frame size does not match the GIF size.");
    let skip: Uint8Array | null = null;
    let box = { x: 0, y: 0, w: width, h: height };
    if (this.opts.differencing && !transparent) {
      if (this.reference) {
        const diff = changedPixels(px, this.reference, width, height, this.opts.lossy);
        skip = diff.skip;
        box = diff.box;
      } else {
        this.reference = new Uint8ClampedArray(px.length);
        this.reference.set(px);
      }
    }
    const region = crop(px, width, box);
    const regionSkip = skip && cropMask(skip, width, box);
    // One palette slot is always kept for "see-through".
    const palette = this.shared ?? medianCut([visible(region, regionSkip)], this.opts.colors - 1);
    const clearIndex = palette.length / 3;
    const bits = paletteBits(clearIndex + 1);
    const indices = mapPixels(region, box.w, palette, {
      dither: this.opts.dither,
      lossy: this.opts.lossy,
      transparent: clearIndex,
      skip: regionSkip,
    });
    const cs = Math.max(0, Math.min(65535, Math.round(delay)));
    const disposal = transparent ? 2 : 1;
    this.push(new Uint8Array([0x21, 0xf9, 4, (disposal << 2) | 1, ...u16(cs), clearIndex, 0]));
    const local = this.shared ? 0 : 0x80 | (bits - 1);
    this.push(new Uint8Array([0x2c, ...u16(box.x), ...u16(box.y), ...u16(box.w), ...u16(box.h), local]));
    if (!this.shared) this.push(padPalette(palette, bits));
    const min = Math.max(2, bits);
    this.push(new Uint8Array([min]));
    this.push(subBlocks(lzwEncode(indices, min)));
  }

  finish(): Uint8Array<ArrayBuffer> {
    this.push(new Uint8Array([0x3b]));
    const out = new Uint8Array(this.size);
    let at = 0;
    for (const c of this.chunks) {
      out.set(c, at);
      at += c.length;
    }
    this.chunks = [];
    return out;
  }
}

const u16 = (n: number) => [n & 255, (n >> 8) & 255];
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

function paletteBits(n: number): number {
  let bits = 1;
  while (1 << bits < n) bits++;
  return bits;
}

function padPalette(palette: Uint8Array, bits: number): Uint8Array {
  const out = new Uint8Array(3 << bits);
  out.set(palette);
  return out;
}

function subBlocks(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + Math.ceil(data.length / 255) + 1);
  let o = 0;
  for (let i = 0; i < data.length; i += 255) {
    const n = Math.min(255, data.length - i);
    out[o++] = n;
    out.set(data.subarray(i, i + n), o);
    o += n;
  }
  return out;
}

/**
 * Marks pixels that match what is already on screen. `ref` holds the source colour of each pixel when it was
 * last written and is updated here, so small differences cannot add up over many frames.
 */
function changedPixels(px: Uint8ClampedArray, ref: Uint8ClampedArray, width: number, height: number, lossy: number) {
  const skip = new Uint8Array(width * height);
  const limit = 2 + lossy / 5;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const p = i * 4;
      if (
        Math.abs(px[p]! - ref[p]!) <= limit &&
        Math.abs(px[p + 1]! - ref[p + 1]!) <= limit &&
        Math.abs(px[p + 2]! - ref[p + 2]!) <= limit
      ) {
        skip[i] = 1;
        continue;
      }
      ref[p] = px[p]!;
      ref[p + 1] = px[p + 1]!;
      ref[p + 2] = px[p + 2]!;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  const box = x1 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  return { skip, box };
}

interface Box { x: number; y: number; w: number; h: number }

function crop(px: Uint8ClampedArray, width: number, box: Box): Uint8ClampedArray {
  if (box.w === width && box.h * width * 4 === px.length) return px;
  const out = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const s = ((box.y + y) * width + box.x) * 4;
    out.set(px.subarray(s, s + box.w * 4), y * box.w * 4);
  }
  return out;
}

function cropMask(mask: Uint8Array, width: number, box: Box): Uint8Array {
  const out = new Uint8Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) {
    const s = (box.y + y) * width + box.x;
    out.set(mask.subarray(s, s + box.w), y * box.w);
  }
  return out;
}

/** The palette of a changed region should only spend colours on pixels that are really drawn. */
function visible(px: Uint8ClampedArray, skip: Uint8Array | null): Uint8ClampedArray {
  if (!skip) return px;
  const out = px.slice();
  for (let i = 0; i < skip.length; i++) if (skip[i]) out[i * 4 + 3] = 0;
  return out;
}
