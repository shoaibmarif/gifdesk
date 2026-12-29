/** Area-average resize (good for shrinking; for growing it repeats pixels). */
export function resizeRgba(
  src: Uint8ClampedArray<ArrayBuffer>,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Uint8ClampedArray<ArrayBuffer> {
  if (sw === dw && sh === dh) return src.slice();
  const out = new Uint8ClampedArray(dw * dh * 4);
  const xs = Array.from({ length: dw + 1 }, (_, i) => (i * sw) / dw);
  for (let y = 0; y < dh; y++) {
    const top = (y * sh) / dh;
    const bottom = ((y + 1) * sh) / dh;
    for (let x = 0; x < dw; x++) {
      const left = xs[x]!;
      const right = xs[x + 1]!;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let total = 0;
      for (let sy = Math.floor(top); sy < bottom; sy++) {
        const wy = Math.min(sy + 1, bottom) - Math.max(sy, top);
        for (let sx = Math.floor(left); sx < right; sx++) {
          const weight = wy * (Math.min(sx + 1, right) - Math.max(sx, left));
          const p = (sy * sw + sx) * 4;
          const alpha = src[p + 3]! * weight;
          r += src[p]! * alpha;
          g += src[p + 1]! * alpha;
          b += src[p + 2]! * alpha;
          a += alpha;
          total += weight;
        }
      }
      const d = (y * dw + x) * 4;
      if (a > 0) {
        out[d] = r / a;
        out[d + 1] = g / a;
        out[d + 2] = b / a;
        out[d + 3] = a / total;
      }
    }
  }
  return out;
}
