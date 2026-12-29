import { averageBlocks, boundsOf, corners, hitBox, hitEllipse, hitPath, softBlur, type Pixels, type Point } from "../layout/annotate.ts";
import { context2d, isRtl, makeCanvas, roundedRect, wrapText, type LoadedImage, type Rect } from "./canvas.ts";

export type Kind = "arrow" | "line" | "rect" | "ellipse" | "pen" | "marker" | "text" | "step" | "blur" | "pixelate" | "solid";

export interface Look {
  color: string;
  width: number;
  fill: boolean;
  size: number;
  bold: boolean;
  pill: boolean;
  shadow: boolean;
  block: number;
}

/** Lines and boxes keep two points, pens keep many, text keeps its top left, a number badge keeps its centre. */
export interface Shape extends Look {
  id: string;
  kind: Kind;
  points: Point[];
  text: string;
  n: number;
}

type Size = Pick<LoadedImage, "width" | "height">;

export const COVERS: Kind[] = ["blur", "pixelate", "solid"];
export const isCover = (shape: Shape) => COVERS.includes(shape.kind);

/** Marks grow with pictures over 1600 px, so a 6 px arrow does not vanish on a camera photo. */
export const unitOf = (image: Size) => Math.max(1, Math.max(image.width, image.height) / 1600);

const markWidth = (shape: Shape, unit: number) => shape.width * unit * (shape.kind === "marker" ? 4 : 1);
const badgeRadius = (shape: Shape, unit: number) => shape.size * unit * 0.72;

export function inkOn(color: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 150 ? "#111418" : "#ffffff";
}

let ruler: CanvasRenderingContext2D | null = null;

function layoutText(shape: Shape, image: Size) {
  const size = shape.size * unitOf(image);
  const pad = size * 0.35;
  const font = `${shape.bold ? 700 : 500} ${size}px system-ui, sans-serif`;
  ruler ??= context2d(makeCanvas(1, 1));
  ruler.font = font;
  const measure = ruler;
  const lines = wrapText(measure, shape.text, Math.max(size * 5, image.width - shape.points[0].x - pad * 2));
  const width = Math.max(size * 0.5, ...lines.map((line) => measure.measureText(line).width));
  const box = { ...shape.points[0], width: width + pad * 2, height: lines.length * size * 1.35 + pad * 2 };
  return { font, lines, size, pad, box };
}

export function shapeBox(shape: Shape, image: Size): Rect {
  if (shape.kind === "text") return layoutText(shape, image).box;
  if (shape.kind !== "step") return boundsOf(shape.points);
  const radius = badgeRadius(shape, unitOf(image));
  const [{ x, y }] = shape.points;
  return { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 };
}

/** Where the drag handles sit. Text and numbers have one, which changes their size. */
export function handlesOf(shape: Shape, image: Size): Point[] {
  if (shape.kind === "arrow" || shape.kind === "line") return shape.points;
  const all = corners(shapeBox(shape, image));
  return shape.kind === "text" || shape.kind === "step" ? [all[2]] : all;
}

export function hitShape(shape: Shape, p: Point, tolerance: number, image: Size): boolean {
  const reach = tolerance + markWidth(shape, unitOf(image)) / 2;
  if (["arrow", "line", "pen", "marker"].includes(shape.kind)) return hitPath(shape.points, p, reach);
  if (shape.kind === "ellipse") return hitEllipse(shapeBox(shape, image), p, reach, shape.fill);
  if (shape.kind === "rect") return hitBox(shapeBox(shape, image), p, reach, shape.fill);
  return hitBox(shapeBox(shape, image), p, tolerance, true);
}

/** Whole pixels inside the picture, so a cover never leaves a half see-through edge. */
export function wholeRect({ x, y, width, height }: Rect, image: Size): Rect {
  const left = Math.min(image.width, Math.max(0, Math.floor(x)));
  const top = Math.min(image.height, Math.max(0, Math.floor(y)));
  return {
    x: left,
    y: top,
    width: Math.max(0, Math.min(image.width, Math.ceil(x + width)) - left),
    height: Math.max(0, Math.min(image.height, Math.ceil(y + height)) - top),
  };
}

const patches = new WeakMap<Shape, { source: HTMLCanvasElement; canvas: HTMLCanvasElement }>();

function patchOf(shape: Shape, image: LoadedImage, area: Rect) {
  const known = patches.get(shape);
  if (known?.source === image.source) return known.canvas;
  const blurred = shape.kind === "blur";
  const block = Math.max(2, Math.round((shape.block * unitOf(image)) / (blurred ? 4 : 1)));
  const pixels: Pixels = context2d(image.source).getImageData(area.x, area.y, area.width, area.height);
  const average = averageBlocks(pixels, block);
  const { data, width, height } = blurred ? softBlur(average, 3) : average;
  const small = makeCanvas(width, height);
  context2d(small).putImageData(new ImageData(data, width, height), 0, 0);
  const canvas = makeCanvas(area.width, area.height);
  const context = context2d(canvas);
  context.imageSmoothingEnabled = blurred;
  context.drawImage(small, 0, 0, width * block, height * block);
  patches.set(shape, { source: image.source, canvas });
  return canvas;
}

/**
 * The picture with its covered areas replaced. Blur and pixelate read only the picture and go under solid boxes,
 * so no cover can bring back what another one hides.
 */
export function paintBase(context: CanvasRenderingContext2D, image: LoadedImage, shapes: Shape[]) {
  context.drawImage(image.source, 0, 0);
  for (const kind of COVERS) {
    for (const shape of shapes) {
      if (shape.kind !== kind) continue;
      const area = wholeRect(shapeBox(shape, image), image);
      if (!area.width || !area.height) continue;
      context.clearRect(area.x, area.y, area.width, area.height);
      if (kind === "solid") {
        context.fillStyle = shape.color;
        context.fillRect(area.x, area.y, area.width, area.height);
      } else context.drawImage(patchOf(shape, image, area), area.x, area.y);
    }
  }
}

function tracePath(context: CanvasRenderingContext2D, points: Point[]) {
  const [first] = points;
  const last = points[points.length - 1];
  context.beginPath();
  context.moveTo(first.x, first.y);
  for (let index = 1; index < points.length - 1; index++) {
    const [a, b] = [points[index], points[index + 1]];
    context.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  context.lineTo(last.x, last.y);
}

function traceArrow(context: CanvasRenderingContext2D, [a, b]: Point[], width: number) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  const head = Math.min(length * 0.7, width * 4 + 4);
  const half = width / 2;
  const at = (along: number, side: number) => [a.x + ux * along - uy * side, a.y + uy * along + ux * side] as const;
  context.beginPath();
  context.moveTo(...at(0, -half * 0.6));
  context.lineTo(...at(length - head * 0.85, -half));
  context.lineTo(...at(length - head, -head * 0.55));
  context.lineTo(...at(length, 0));
  context.lineTo(...at(length - head, head * 0.55));
  context.lineTo(...at(length - head * 0.85, half));
  context.lineTo(...at(0, half * 0.6));
  context.closePath();
}

export function paintMark(context: CanvasRenderingContext2D, shape: Shape, image: Size) {
  if (isCover(shape)) return;
  const unit = unitOf(image);
  const width = markWidth(shape, unit);
  const box = shapeBox(shape, image);
  context.save();
  context.fillStyle = context.strokeStyle = shape.color;
  context.lineWidth = width;
  context.lineCap = context.lineJoin = "round";
  if (shape.shadow && (shape.kind === "arrow" || shape.kind === "line")) {
    // Canvas shadows ignore the current scale, so it is applied by hand.
    const scale = context.getTransform().a * unit;
    context.shadowColor = "rgba(0, 0, 0, 0.45)";
    context.shadowBlur = 8 * scale;
    context.shadowOffsetY = 3 * scale;
  }
  switch (shape.kind) {
    case "arrow":
      traceArrow(context, shape.points, width);
      context.fill();
      break;
    case "marker":
      context.globalAlpha = 0.4;
    // falls through
    case "line":
    case "pen":
      tracePath(context, shape.points);
      context.stroke();
      break;
    case "rect":
    case "ellipse":
      context.beginPath();
      if (shape.kind === "rect") context.rect(box.x, box.y, box.width, box.height);
      else context.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
      if (shape.fill) {
        context.globalAlpha = 0.25;
        context.fill();
        context.globalAlpha = 1;
      }
      context.stroke();
      break;
    case "step": {
      const [{ x, y }] = shape.points;
      const radius = box.width / 2;
      context.beginPath();
      context.arc(x, y, radius * 0.94, 0, Math.PI * 2);
      context.fill();
      context.lineWidth = radius * 0.12;
      context.strokeStyle = inkOn(shape.color);
      context.stroke();
      context.fillStyle = inkOn(shape.color);
      context.font = `700 ${radius * (shape.n > 99 ? 0.75 : shape.n > 9 ? 0.95 : 1.15)}px system-ui, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(shape.n), x, y + radius * 0.06);
      break;
    }
    case "text": {
      if (!shape.text.trim()) break;
      const { font, lines, size, pad } = layoutText(shape, image);
      if (shape.pill) {
        roundedRect(context, box, size * 0.35);
        context.fill();
        context.fillStyle = inkOn(shape.color);
      }
      const rtl = isRtl(shape.text);
      context.font = font;
      context.direction = rtl ? "rtl" : "ltr";
      context.textAlign = rtl ? "right" : "left";
      context.textBaseline = "middle";
      lines.forEach((line, index) => context.fillText(line, rtl ? box.x + box.width - pad : box.x + pad, box.y + pad + (index + 0.5) * size * 1.35));
    }
  }
  context.restore();
}

/** The finished picture. Covers are applied at the picture's own size first, so scaling never mixes hidden pixels back in. */
export function renderAnnotated(image: LoadedImage, shapes: Shape[], crop: Rect | null, scale: number) {
  const area = wholeRect(crop ?? { x: 0, y: 0, width: image.width, height: image.height }, image);
  const base = makeCanvas(image.width, image.height);
  paintBase(context2d(base), image, shapes);
  const canvas = makeCanvas(Math.max(1, Math.round(area.width * scale)), Math.max(1, Math.round(area.height * scale)));
  const context = context2d(canvas);
  context.scale(scale, scale);
  context.translate(-area.x, -area.y);
  context.drawImage(base, 0, 0);
  for (const shape of shapes) paintMark(context, shape, image);
  return canvas;
}
