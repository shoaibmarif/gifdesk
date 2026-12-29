export type Direction = "vertical" | "horizontal";
export type Match = "smallest" | "largest" | "fixed" | "none";
export type Align = "start" | "center" | "end";
export interface Size {
  w: number;
  h: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}
export interface StitchOptions {
  direction: Direction;
  match: Match;
  /** Width (or height, when horizontal) used by "fixed". */
  fixed: number;
  gap: number;
  align: Align;
}

/** Where each picture goes, in whole pixels. `bands` are the full-width slots the pictures sit in. */
export function stitchLayout(pieces: Size[], { direction, match, fixed, gap, align }: StitchOptions) {
  const vertical = direction === "vertical";
  const sides = pieces.map((piece) => (vertical ? piece.w : piece.h));
  const across = match === "fixed" ? fixed : sides.reduce((a, b) => (match === "smallest" ? Math.min(a, b) : Math.max(a, b)), sides[0] ?? 1);
  let at = 0;
  const bands: Box[] = [];
  const scales: number[] = [];
  const rects = pieces.map((piece, i): Box => {
    const side = vertical ? piece.w : piece.h;
    const scale = match === "none" ? 1 : across / side;
    const own = match === "none" ? side : across;
    const long = Math.max(1, Math.round((vertical ? piece.h : piece.w) * scale));
    const inset = align === "start" ? 0 : Math.round((across - own) / (align === "end" ? 1 : 2));
    if (i) at += gap;
    const start = at;
    at += long;
    scales.push(scale);
    bands.push(vertical ? { x: 0, y: start, w: across, h: long } : { x: start, y: 0, w: long, h: across });
    return vertical ? { x: inset, y: start, w: own, h: long } : { x: start, y: inset, w: long, h: own };
  });
  return { width: vertical ? across : at, height: vertical ? at : across, rects, bands, scales };
}

/** Equal slices along the long direction, each inside the canvas limits. One slice means it fits. */
export function splitParts(width: number, height: number, direction: Direction, maxArea: number, maxSide: number): Box[] {
  const long = direction === "vertical" ? height : width;
  const across = direction === "vertical" ? width : height;
  const room = Math.max(1, Math.min(maxSide, Math.floor(maxArea / across)));
  const count = Math.max(1, Math.ceil(long / room));
  return Array.from({ length: count }, (_, i) => {
    // Floor on both edges keeps every slice at or under ceil(long / count), which is within `room`.
    const from = Math.floor((long * i) / count);
    const size = Math.floor((long * (i + 1)) / count) - from;
    return direction === "vertical" ? { x: 0, y: from, w: width, h: size } : { x: from, y: 0, w: size, h: height };
  });
}

/** One FNV-1a hash per pixel row of RGBA data. */
export function rowHashes(data: Uint8ClampedArray, width: number): Uint32Array {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
  const hashes = new Uint32Array(pixels.length / width);
  for (let y = 0, i = 0; y < hashes.length; y++) {
    let hash = 0x811c9dc5;
    for (const end = i + width; i < end; i++) {
      hash = Math.imul(hash ^ pixels[i]!, 0x01000193);
      hash ^= hash >>> 15;
    }
    hashes[y] = hash;
  }
  return hashes;
}

export interface Overlap {
  /** Rows to drop from the bottom of the first picture. */
  cutA: number;
  /** Rows to drop from the top of the second picture. */
  cutB: number;
  rows: number;
}

/**
 * Finds rows shown at the end of A and again at the start of B, and says what to cut so they appear
 * once. A fixed footer under the match in A, or a fixed header above it in B, is cut as well.
 * Matches that are mostly flat colour are ignored, because blank space repeats everywhere.
 */
export function findOverlap(a: Uint32Array, b: Uint32Array, minRows = 40, reach = 0.3): Overlap | null {
  const aFrom = Math.floor(a.length * (1 - reach));
  const bTo = Math.ceil(b.length * reach);
  let best: (Overlap & { changes: number }) | null = null;
  for (let shift = aFrom - bTo + 1; shift < a.length; shift++) {
    let rows = 0;
    let changes = 0;
    const last = Math.min(a.length, shift + bTo);
    for (let i = Math.max(aFrom, shift); i < last; i++) {
      if (a[i] !== b[i - shift]) {
        rows = changes = 0;
        continue;
      }
      if (rows && a[i] !== a[i - 1]) changes++;
      rows++;
      if (rows >= minRows && changes >= 8 && (!best || changes > best.changes || (changes === best.changes && rows > best.rows))) {
        best = { cutA: a.length - i - 1, cutB: i - shift + 1, rows, changes };
      }
    }
  }
  return best && { cutA: best.cutA, cutB: best.cutB, rows: best.rows };
}
