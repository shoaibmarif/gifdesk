import { compositeFrames, decodeGif, shownDelay, type Gif } from "./decode.ts";
import { GifEncoder } from "./encode.ts";
import type { Dither } from "./quantize.ts";
import { resizeRgba } from "./resize.ts";

export interface CompressOptions {
  colors: number;
  /** 0.05..1 */
  scale: number;
  /** 1 = keep all, 2 = every 2nd frame, 3 = every 3rd. */
  keepEvery: number;
  lossy: number;
  dither: Dither;
  /** Frames to cut from each end. */
  trimStart: number;
  trimEnd: number;
  /** Fractions (0..1) of the picture to keep, or null for all of it. */
  crop: { x: number; y: number; w: number; h: number } | null;
  /** Aim for this many bytes, or 0. */
  targetBytes: number;
}

export interface CompressResult {
  bytes: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
  frames: number;
  colors: number;
  scale: number;
  /** False when a target size was asked for and could not be met. */
  metTarget: boolean;
}

export const LEVELS = {
  light: { colors: 256, scale: 1, keepEvery: 1, lossy: 0, dither: "floyd" },
  balanced: { colors: 128, scale: 1, keepEvery: 1, lossy: 0, dither: "none" },
  strong: { colors: 64, scale: 0.75, keepEvery: 1, lossy: 30, dither: "none" },
} as const satisfies Record<string, Partial<CompressOptions>>;

const MAX_TRIES = 8;

export function compressGif(
  input: Uint8Array,
  opts: CompressOptions,
  onProgress: (fraction: number, label: string) => void = () => {},
): CompressResult {
  const gif = decodeGif(input);
  if (!opts.targetBytes) return { ...encodeOnce(gif, opts, (f) => onProgress(f, "Compressing")), metTarget: true };

  // Try the chosen settings first, then fewer colours, then search the scale.
  let tries = 0;
  const attempt = (o: CompressOptions) => {
    const n = tries++;
    return encodeOnce(gif, o, (f) => onProgress((n + f) / MAX_TRIES, `Trying size ${n + 1} of up to ${MAX_TRIES}`));
  };
  let settings = opts;
  let best = attempt(settings);
  for (const colors of [64, 32]) {
    if (best.bytes.length <= opts.targetBytes) return { ...best, metTarget: true };
    if (colors >= settings.colors) continue;
    settings = { ...settings, colors, lossy: Math.max(settings.lossy, 20), dither: "none" };
    best = attempt(settings);
  }
  if (best.bytes.length <= opts.targetBytes) return { ...best, metTarget: true };
  let low = 0.1;
  let high = settings.scale;
  let fit: ReturnType<typeof encodeOnce> | null = null;
  while (tries < MAX_TRIES) {
    // File size grows roughly with area, so the first guess aims at the answer instead of the middle.
    const guess = fit ? (low + high) / 2 : Math.sqrt(opts.targetBytes / best.bytes.length) * best.scale * 0.95;
    const scale = Math.max(low, Math.min(high * 0.98, guess));
    const r = attempt({ ...settings, scale });
    if (r.bytes.length <= opts.targetBytes) {
      fit = r;
      low = scale;
      if (r.bytes.length > opts.targetBytes * 0.92) break;
    } else {
      best = r;
      high = scale;
      if (scale <= 0.1) break;
    }
  }
  return fit ? { ...fit, metTarget: true } : { ...best, metTarget: false };
}

function encodeOnce(gif: Gif, opts: CompressOptions, onProgress: (f: number) => void): Omit<CompressResult, "metTarget"> {
  const c = opts.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const cx = Math.min(gif.width - 1, Math.round(c.x * gif.width));
  const cy = Math.min(gif.height - 1, Math.round(c.y * gif.height));
  const cw = Math.max(1, Math.min(gif.width - cx, Math.round(c.w * gif.width)));
  const ch = Math.max(1, Math.min(gif.height - cy, Math.round(c.h * gif.height)));
  const width = Math.max(1, Math.round(cw * opts.scale));
  const height = Math.max(1, Math.round(ch * opts.scale));

  const first = Math.min(gif.frames.length - 1, Math.max(0, opts.trimStart));
  const last = Math.max(first, gif.frames.length - 1 - Math.max(0, opts.trimEnd));
  const kept = new Map<number, number>();
  let owner = first;
  for (let i = first; i <= last; i++) {
    if ((i - first) % opts.keepEvery === 0) kept.set((owner = i), 0);
    kept.set(owner, kept.get(owner)! + shownDelay(gif.frames[i]!.delay));
  }

  const frame = (canvas: Uint8ClampedArray<ArrayBuffer>) => {
    let px = canvas;
    if (cw !== gif.width || ch !== gif.height) {
      px = new Uint8ClampedArray(cw * ch * 4);
      for (let y = 0; y < ch; y++) {
        const s = ((cy + y) * gif.width + cx) * 4;
        px.set(canvas.subarray(s, s + cw * 4), y * cw * 4);
      }
    }
    return resizeRgba(px, cw, ch, width, height);
  };

  // First pass: is anything see-through, and which colours are used across the whole animation?
  let transparent = false;
  const step = Math.max(1, Math.floor((cw * ch * kept.size) / 400_000));
  const sample = new Uint8ClampedArray(Math.ceil((cw * ch * kept.size) / step) * 4 + 4);
  let n = 0;
  let skip = 0;
  let i = 0;
  for (const canvas of compositeFrames(gif)) {
    if (kept.has(i++)) {
      for (let y = cy; y < cy + ch; y++) {
        for (let x = cx; x < cx + cw; x++) {
          const p = (y * gif.width + x) * 4;
          if (canvas[p + 3]! < 128) transparent = true;
          if (++skip >= step && n + 4 <= sample.length) {
            skip = 0;
            sample.set(canvas.subarray(p, p + 4), n);
            n += 4;
          }
        }
      }
    }
  }

  const encoder = new GifEncoder({
    width,
    height,
    colors: opts.colors,
    dither: opts.dither,
    plays: gif.plays,
    differencing: true,
    lossy: opts.lossy,
    transparent,
    sample: sample.subarray(0, n) as Uint8ClampedArray,
  });
  i = 0;
  let done = 0;
  for (const canvas of compositeFrames(gif)) {
    const delay = kept.get(i++);
    if (delay === undefined) continue;
    encoder.addFrame(frame(canvas), delay);
    onProgress(++done / kept.size);
  }
  return { bytes: encoder.finish(), width, height, frames: kept.size, colors: opts.colors, scale: opts.scale };
}
