export type Dither = "none" | "ordered" | "floyd";

/** Median cut on a 5-bit histogram. Returns RGB triplets, at most `colors` of them, never empty. */
export function medianCut(samples: readonly Uint8ClampedArray[], colors: number): Uint8Array {
  const count = new Uint32Array(32768);
  const sum = new Float64Array(32768 * 3);
  for (const px of samples) {
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3]! < 128) continue;
      const r = px[i]!;
      const g = px[i + 1]!;
      const b = px[i + 2]!;
      const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      count[k]!++;
      sum[k * 3]! += r;
      sum[k * 3 + 1]! += g;
      sum[k * 3 + 2]! += b;
    }
  }
  const used: number[] = [];
  for (let k = 0; k < 32768; k++) if (count[k]) used.push(k);
  if (!used.length) return new Uint8Array(3);

  const avg = (k: number, ch: number) => sum[k * 3 + ch]! / count[k]!;
  interface Box { keys: number[]; ch: number; score: number }
  const makeBox = (keys: number[]): Box => {
    let ch = 0;
    let range = -1;
    let n = 0;
    for (const k of keys) n += count[k]!;
    for (let c = 0; c < 3; c++) {
      let lo = 256;
      let hi = -1;
      for (const k of keys) {
        const v = avg(k, c);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (hi - lo > range) {
        range = hi - lo;
        ch = c;
      }
    }
    // Weighing range above population keeps small but distinct colours (a red cursor on a grey screen).
    return { keys, ch, score: keys.length < 2 ? -1 : range * Math.sqrt(n) };
  };
  const boxes = [makeBox(used)];
  while (boxes.length < colors) {
    let best = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i]!.score > boxes[best]!.score) best = i;
    const box = boxes[best]!;
    if (box.score <= 0) break;
    const keys = box.keys.sort((a, b) => avg(a, box.ch) - avg(b, box.ch));
    let total = 0;
    for (const k of keys) total += count[k]!;
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < keys.length - 1; i++) {
      acc += count[keys[i]!]!;
      cut = i + 1;
      if (acc >= total / 2) break;
    }
    boxes.splice(best, 1, makeBox(keys.slice(0, cut)), makeBox(keys.slice(cut)));
  }
  const palette = new Uint8Array(boxes.length * 3);
  boxes.forEach((box, i) => {
    let n = 0;
    const s = [0, 0, 0];
    for (const k of box.keys) {
      n += count[k]!;
      for (let c = 0; c < 3; c++) s[c]! += sum[k * 3 + c]!;
    }
    for (let c = 0; c < 3; c++) palette[i * 3 + c] = Math.round(s[c]! / n);
  });
  return palette;
}

/** Nearest-colour lookup with a lazily filled 6-bit-per-channel cache. */
export function nearestColor(palette: Uint8Array): (r: number, g: number, b: number) => number {
  const cache = new Int16Array(1 << 18).fill(-1);
  const n = palette.length / 3;
  return (r, g, b) => {
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    const hit = cache[key]!;
    if (hit >= 0) return hit;
    let best = 0;
    let dist = Infinity;
    for (let i = 0; i < n; i++) {
      const dr = palette[i * 3]! - r;
      const dg = palette[i * 3 + 1]! - g;
      const db = palette[i * 3 + 2]! - b;
      const d = dr * dr * 3 + dg * dg * 6 + db * db;
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    cache[key] = best;
    return best;
  };
}

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
];

/**
 * Maps RGBA to palette indices. Pixels where `skip[i]` is set, and transparent pixels, get `transparent`.
 * `lossy` (0-100) reuses the left or upper neighbour's colour when it is close enough, which makes longer LZW runs.
 */
export function mapPixels(
  px: Uint8ClampedArray,
  width: number,
  palette: Uint8Array,
  opts: { dither: Dither; lossy: number; transparent: number; skip: Uint8Array | null },
): Uint8Array {
  const n = px.length / 4;
  const out = new Uint8Array(n);
  const near = nearestColor(palette);
  const { skip, transparent } = opts;
  const tol = opts.lossy > 0 ? (opts.lossy * 1.2) ** 2 : 0;
  const spread = 160 / Math.cbrt(palette.length / 3);
  let cur = new Float32Array((width + 2) * 3);
  let nxt = new Float32Array((width + 2) * 3);
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const close = (idx: number, r: number, g: number, b: number) => {
    const dr = palette[idx * 3]! - r;
    const dg = palette[idx * 3 + 1]! - g;
    const db = palette[idx * 3 + 2]! - b;
    return dr * dr + dg * dg + db * db <= tol;
  };
  for (let i = 0; i < n; i++) {
    const x = i % width;
    if (x === 0 && opts.dither === "floyd") {
      [cur, nxt] = [nxt, cur];
      nxt.fill(0);
    }
    const p = i * 4;
    if (skip?.[i] || px[p + 3]! < 128) {
      out[i] = transparent;
      continue;
    }
    const r0 = px[p]!;
    const g0 = px[p + 1]!;
    const b0 = px[p + 2]!;
    if (tol) {
      const left = x > 0 ? out[i - 1]! : transparent;
      if (left !== transparent && close(left, r0, g0, b0)) {
        out[i] = left;
        continue;
      }
      const up = i >= width ? out[i - width]! : transparent;
      if (up !== transparent && close(up, r0, g0, b0)) {
        out[i] = up;
        continue;
      }
    }
    if (opts.dither === "floyd") {
      const e = (x + 1) * 3;
      const r = clamp(r0 + cur[e]!);
      const g = clamp(g0 + cur[e + 1]!);
      const b = clamp(b0 + cur[e + 2]!);
      const c = near(r | 0, g | 0, b | 0);
      out[i] = c;
      const err = [r - palette[c * 3]!, g - palette[c * 3 + 1]!, b - palette[c * 3 + 2]!];
      for (let ch = 0; ch < 3; ch++) {
        const v = err[ch]! / 16;
        cur[e + 3 + ch]! += v * 7;
        nxt[e - 3 + ch]! += v * 3;
        nxt[e + ch]! += v * 5;
        nxt[e + 3 + ch]! += v;
      }
    } else if (opts.dither === "ordered") {
      const d = (BAYER[(((i / width) | 0) % 8) * 8 + (x % 8)]! / 64 - 0.5) * spread;
      out[i] = near(clamp(r0 + d) | 0, clamp(g0 + d) | 0, clamp(b0 + d) | 0);
    } else {
      out[i] = near(r0, g0, b0);
    }
  }
  return out;
}
