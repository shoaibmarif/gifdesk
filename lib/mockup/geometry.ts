import type { Rect } from "../export/canvas.ts";

export type Point = { x: number; y: number };
/** Maps a spot on a flat picture (0..1 across, 0..1 down) to where it lands after the tilt. */
export type Projection = (u: number, v: number) => Point;
export type Affine = [a: number, b: number, c: number, d: number, e: number, f: number];

/** Turns a flat card in space, seen by a camera 2.5 card lengths away, then fits the result back into its box. */
export function tilt(rect: Rect, yaw: number, pitch: number): Projection {
  const [y, p] = [(yaw * Math.PI) / 180, (pitch * Math.PI) / 180];
  const distance = 2.5 * Math.max(rect.width, rect.height);
  const raw: Projection = (u, v) => {
    const across = (u - 0.5) * rect.width;
    const down = (v - 0.5) * rect.height;
    const depth = across * Math.sin(y);
    const near = distance / (distance + down * Math.sin(p) + depth * Math.cos(p));
    return { x: across * Math.cos(y) * near, y: (down * Math.cos(p) - depth * Math.sin(p)) * near };
  };
  const corners = [raw(0, 0), raw(1, 0), raw(1, 1), raw(0, 1)];
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(rect.width / (right - left), rect.height / (bottom - top));
  return (u, v) => {
    const point = raw(u, v);
    return {
      x: rect.x + rect.width / 2 + (point.x - (left + right) / 2) * scale,
      y: rect.y + rect.height / 2 + (point.y - (top + bottom) / 2) * scale,
    };
  };
}

type Triangle = [Point, Point, Point];

/** The canvas transform that carries one triangle onto another. */
export function affine([s0, s1, s2]: Triangle, [d0, d1, d2]: Triangle): Affine {
  const [ux, uy, vx, vy] = [s1.x - s0.x, s1.y - s0.y, s2.x - s0.x, s2.y - s0.y];
  const area = ux * vy - vx * uy;
  const solve = (p: number, q: number) => [(p * vy - q * uy) / area, (q * ux - p * vx) / area] as const;
  const [a, c] = solve(d1.x - d0.x, d2.x - d0.x);
  const [b, d] = solve(d1.y - d0.y, d2.y - d0.y);
  return [a, b, c, d, d0.x - a * s0.x - c * s0.y, d0.y - b * s0.x - d * s0.y];
}

/** Splits the picture into a grid of triangles, each with the flat transform closest to the true perspective. */
export function mesh(width: number, height: number, project: Projection, cells = 16) {
  const result: { target: Triangle; transform: Affine }[] = [];
  const add = (...spots: [number, number][]) => {
    const source = spots.map(([u, v]) => ({ x: u * width, y: v * height })) as Triangle;
    const target = spots.map(([u, v]) => project(u, v)) as Triangle;
    result.push({ target, transform: affine(source, target) });
  };
  for (let row = 0; row < cells; row++)
    for (let column = 0; column < cells; column++) {
      const [l, t, r, b] = [column / cells, row / cells, (column + 1) / cells, (row + 1) / cells];
      add([l, t], [r, t], [r, b]);
      add([l, t], [r, b], [l, b]);
    }
  return result;
}

/** A small picture is never drawn at more than twice its own size. */
export const MAX_ENLARGE = 2;

/** Output size and card position. `height: null` lets the picture hug the card. */
export function cardLayout(
  content: { width: number; height: number },
  output: { width: number; height: number | null; padding: number; caption: number },
) {
  const { width, height, caption } = output;
  const padding = Math.min(output.padding, width / 4, (height ?? Infinity) / 4);
  const across = (width - 2 * padding) / content.width;
  const down = height === null ? Infinity : Math.max(20, height - 2 * padding - caption) / content.height;
  const scale = Math.min(across, down, MAX_ENLARGE);
  const card = { width: content.width * scale, height: content.height * scale };
  const total = {
    width: height === null ? Math.round(card.width + 2 * padding) : width,
    height: height ?? Math.round(card.height + caption + 2 * padding),
  };
  const top = (total.height - card.height - caption) / 2;
  return { ...total, padding, scale, top, card: { x: (total.width - card.width) / 2, y: top, ...card } };
}

/** Fills the box; anything too tall loses its bottom, because the top of a page matters most. */
export function coverTop(width: number, height: number, box: Rect): Rect {
  const scale = Math.max(box.width / width, box.height / height);
  return { x: box.x + (box.width - width * scale) / 2, y: box.y, width: width * scale, height: height * scale };
}

/** Part of the picture (0..1) that falls outside when it covers a box of another shape. */
export function cropShare(width: number, height: number, box: { width: number; height: number }) {
  const ratio = width / height / (box.width / box.height);
  return 1 - Math.min(ratio, 1 / ratio);
}

/** Scroll position (0..1) at a moment (0..1) of the clip: rests at both ends, eases between. */
export function scrollAt(time: number) {
  const t = Math.min(1, Math.max(0, (time - 0.08) / 0.84));
  return t * t * (3 - 2 * t);
}

export const MAX_ADDRESS = 80;
export function shortAddress(text: string) {
  const letters = [...text.trim()];
  return letters.length > MAX_ADDRESS ? `${letters.slice(0, MAX_ADDRESS - 1).join("")}…` : letters.join("");
}

export function isDark(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
}
