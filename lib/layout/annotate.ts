import type { Rect } from "../export/canvas.ts";

export interface Point {
  x: number;
  y: number;
}

/** Turns the line from `from` to `to` to the nearest 15 degrees and keeps its length. */
export function snapAngle(from: Point, to: Point): Point {
  const step = Math.PI / 12;
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}

/** Moves `to` so the box from `from` has equal sides. */
export function snapSquare(from: Point, to: Point): Point {
  const side = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  return { x: from.x + (to.x < from.x ? -side : side), y: from.y + (to.y < from.y ? -side : side) };
}

export function boundsOf(points: Point[]): Rect {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Corners in the order top left, top right, bottom right, bottom left. */
export function corners({ x, y, width, height }: Rect): Point[] {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** Box after dragging one corner to `to`. The opposite corner stays, also when the drag crosses it. */
export function resizeBox(box: Rect, corner: number, to: Point, square = false): Rect {
  const anchor = corners(box)[(corner + 2) % 4];
  return boundsOf([anchor, square ? snapSquare(anchor, to) : to]);
}

/** Moves points from one box to another. A flat side has nothing to scale, so it only shifts. */
export function scalePoints(points: Point[], from: Rect, to: Rect): Point[] {
  const sx = from.width ? to.width / from.width : 1;
  const sy = from.height ? to.height / from.height : 1;
  return points.map(({ x, y }) => ({ x: to.x + (x - from.x) * sx, y: to.y + (y - from.y) * sy }));
}

export function hitPath(points: Point[], p: Point, tolerance: number): boolean {
  return points.some((a, index) => {
    const b = points[Math.min(index + 1, points.length - 1)];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy) <= tolerance;
  });
}

/** A filled box can be picked anywhere inside. An outline only near its edge. */
export function hitBox({ x, y, width, height }: Rect, p: Point, tolerance: number, filled: boolean): boolean {
  const depth = Math.min(p.x - x, x + width - p.x, p.y - y, y + height - p.y);
  return depth >= -tolerance && (filled || depth <= tolerance);
}

export function hitEllipse({ x, y, width, height }: Rect, p: Point, tolerance: number, filled: boolean): boolean {
  const [rx, ry] = [Math.max(width / 2, 0.5), Math.max(height / 2, 0.5)];
  const reach = Math.hypot((p.x - x - width / 2) / rx, (p.y - y - height / 2) / ry);
  const slack = tolerance / Math.min(rx, ry);
  return reach <= 1 + slack && (filled || reach >= 1 - slack);
}

export interface Pixels {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** One pixel per block, each the average of its block. Detail inside a block is gone for good. */
export function averageBlocks(source: Pixels, block: number): Pixels {
  const size = Math.max(1, Math.round(block));
  const width = Math.ceil(source.width / size);
  const height = Math.ceil(source.height / size);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      let [red, green, blue, alpha, count] = [0, 0, 0, 0, 0];
      const right = Math.min(source.width, (column + 1) * size);
      const bottom = Math.min(source.height, (row + 1) * size);
      for (let y = row * size; y < bottom; y++) {
        for (let x = column * size; x < right; x++) {
          const at = (y * source.width + x) * 4;
          const a = source.data[at + 3];
          red += source.data[at] * a;
          green += source.data[at + 1] * a;
          blue += source.data[at + 2] * a;
          alpha += a;
          count++;
        }
      }
      data.set(alpha ? [red / alpha, green / alpha, blue / alpha, alpha / count] : [0, 0, 0, 0], (row * width + column) * 4);
    }
  }
  return { data, width, height };
}

/** Three box passes each way, close to a Gaussian blur. Written out because Safari has no canvas blur filter. */
export function softBlur(source: Pixels, radius: number): Pixels {
  const { width, height } = source;
  let from = source.data;
  for (let pass = 0; pass < 6; pass++) {
    const across = pass % 2 === 0;
    const [length, lines] = across ? [width, height] : [height, width];
    const [step, next] = across ? [4, width * 4] : [width * 4, 4];
    const to = new Uint8ClampedArray(from.length);
    for (let line = 0; line < lines; line++) {
      for (let channel = 0; channel < 4; channel++) {
        const base = line * next + channel;
        const read = (index: number) => from[base + Math.min(length - 1, Math.max(0, index)) * step];
        let sum = 0;
        for (let index = -radius; index <= radius; index++) sum += read(index);
        for (let index = 0; index < length; index++) {
          to[base + index * step] = sum / (radius * 2 + 1);
          sum += read(index + radius + 1) - read(index - radius);
        }
      }
    }
    from = to;
  }
  return { data: from, width, height };
}
