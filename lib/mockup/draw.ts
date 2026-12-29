import { context2d, fitRect, makeCanvas, paintBackground, roundedRect, type Rect } from "../export/canvas.ts";
import { mesh, shortAddress, tilt } from "./geometry.ts";

export interface Backdrop {
  bgType: "gradient" | "solid" | "image" | "none";
  color: string;
  color2: string;
  angle: number;
}

/** Until a picture is chosen, the image background shows the gradient. */
export function paintBackdrop(context: CanvasRenderingContext2D, backdrop: Backdrop, picture: HTMLCanvasElement | null, width: number, height: number) {
  if (backdrop.bgType === "image" && picture) {
    const box = fitRect(picture.width, picture.height, { x: 0, y: 0, width, height }, "cover");
    context.drawImage(picture, box.x, box.y, box.width, box.height);
  } else paintBackground(context, { ...backdrop, type: backdrop.bgType === "image" ? "gradient" : backdrop.bgType }, width, height);
}

export type ShadowName = "none" | "soft" | "medium" | "hard";
const SHADOWS: Record<ShadowName, { blur: number; x: number; y: number; color: string }> = {
  none: { blur: 0, x: 0, y: 0, color: "transparent" },
  soft: { blur: 48, x: 0, y: 18, color: "rgb(36 26 32 / 0.28)" },
  medium: { blur: 60, x: 0, y: 26, color: "rgb(36 26 32 / 0.5)" },
  hard: { blur: 0, x: 14, y: 14, color: "rgb(36 26 32 / 0.55)" },
};

/** Draws something on its own layer, so its shadow follows the finished outline. */
export function paintWithShadow(context: CanvasRenderingContext2D, shadow: ShadowName, draw: (layer: CanvasRenderingContext2D) => void) {
  const layer = context2d(makeCanvas(context.canvas.width, context.canvas.height));
  const matrix = context.getTransform();
  layer.setTransform(matrix);
  draw(layer);
  const { blur, x, y, color } = SHADOWS[shadow];
  context.save();
  context.resetTransform();
  // Canvas shadows ignore the transform, so they are scaled by hand.
  context.shadowBlur = blur * matrix.a;
  context.shadowOffsetX = x * matrix.a;
  context.shadowOffsetY = y * matrix.a;
  context.shadowColor = color;
  context.drawImage(layer.canvas, 0, 0);
  context.restore();
}

/** Draws into `rect` in perspective. */
export function paintTilted(layer: CanvasRenderingContext2D, rect: Rect, yaw: number, pitch: number, draw: (flat: CanvasRenderingContext2D) => void) {
  if (!yaw && !pitch) return draw(layer);
  const scale = layer.getTransform().a;
  const flat = context2d(makeCanvas(rect.width * scale, rect.height * scale));
  flat.scale(flat.canvas.width / rect.width, flat.canvas.height / rect.height);
  flat.translate(-rect.x, -rect.y);
  draw(flat);
  for (const { target, transform } of mesh(flat.canvas.width, flat.canvas.height, tilt(rect, yaw, pitch))) {
    const middle = { x: (target[0].x + target[1].x + target[2].x) / 3, y: (target[0].y + target[1].y + target[2].y) / 3 };
    layer.save();
    layer.beginPath();
    for (const { x, y } of target) {
      // Neighbours overlap by about a pixel; without that, hairline gaps show between triangles.
      // shortcut: half-clear parts of a picture draw twice in the overlap, switch to WebGL if that is ever visible.
      const reach = 1 + 2 / scale / Math.hypot(x - middle.x, y - middle.y);
      layer.lineTo(middle.x + (x - middle.x) * reach, middle.y + (y - middle.y) * reach);
    }
    layer.clip();
    layer.transform(...transform);
    layer.drawImage(flat.canvas, 0, 0);
    layer.restore();
  }
}

export interface WindowChrome {
  style: "light" | "dark" | "minimal";
  tabs: boolean;
  address: string;
  title: string;
  icon: HTMLCanvasElement | null;
}

const TAB_ROW = 42;
const BAR_ROW = 50;
const THIN_ROW = 38;
const COLORS = {
  light: { strip: "#e4e5ea", bar: "#f8f8fa", field: "#e9eaef", text: "#33343c", soft: "#7b7d89" },
  dark: { strip: "#1d1e24", bar: "#2d2f38", field: "#1d1e24", text: "#eeeef2", soft: "#a0a2b0" },
  minimal: { strip: "#eeeef2", bar: "#eeeef2", field: "#eeeef2", text: "#5b5d69", soft: "#7b7d89" },
};

/** Size of one chrome unit in screenshot pixels, so the bar looks right on wide and on narrow pictures. */
export const chromeUnit = (width: number, height: number) => Math.max(width / 1280, Math.min(height / 1600, width / 560));
export const chromeHeight = (chrome: WindowChrome | null) =>
  !chrome ? 0 : chrome.style === "minimal" ? THIN_ROW : BAR_ROW + (chrome.tabs ? TAB_ROW : 0);

function fitText(context: CanvasRenderingContext2D, text: string, room: number) {
  if (context.measureText(text).width <= room) return text;
  const letters = [...text];
  while (letters.length && context.measureText(`${letters.join("")}…`).width > room) letters.pop();
  return `${letters.join("")}…`;
}

/** A generic window bar, not a copy of any real browser. Draws from 0,0 in chrome units. */
function drawChrome(c: CanvasRenderingContext2D, width: number, chrome: WindowChrome) {
  const colors = COLORS[chrome.style];
  const thin = chrome.style === "minimal";
  const tabs = chrome.tabs && !thin;
  const height = chromeHeight(chrome);
  const block = (x: number, y: number, w: number, h: number, radius: number | number[], color: string) => {
    roundedRect(c, { x, y, width: w, height: h }, radius);
    c.fillStyle = color;
    c.fill();
  };
  c.fillStyle = tabs ? colors.strip : colors.bar;
  c.fillRect(0, 0, width, height);
  c.textBaseline = "middle";
  const dotsY = (thin ? THIN_ROW : tabs ? TAB_ROW : BAR_ROW) / 2;
  ["#f29cb0", "#f3cd84", "#96d8bb"].forEach((color, i) => {
    c.beginPath();
    c.arc(24 + i * 20, dotsY, 6, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  });
  const address = shortAddress(chrome.address);
  if (thin) {
    c.font = "500 14px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillStyle = colors.text;
    c.fillText(fitText(c, address, width - 190), width / 2, dotsY + 1);
    return;
  }
  c.textAlign = "left";
  if (tabs) {
    const tabWidth = Math.min(250, width - 130);
    block(92, 7, tabWidth, TAB_ROW - 7, [10, 10, 0, 0], colors.bar);
    if (chrome.icon) {
      const box = fitRect(chrome.icon.width, chrome.icon.height, { x: 104, y: 16, width: 17, height: 17 }, "contain");
      c.drawImage(chrome.icon, box.x, box.y, box.width, box.height);
    } else block(105, 17, 15, 15, 5, colors.soft);
    c.font = "500 14px system-ui, sans-serif";
    c.fillStyle = colors.text;
    c.fillText(fitText(c, chrome.title, tabWidth - 72), 130, 25.5);
    c.strokeStyle = colors.soft;
    c.lineWidth = 1.6;
    const closeX = 92 + tabWidth - 20;
    c.beginPath();
    c.moveTo(closeX - 4, 21);
    c.lineTo(closeX + 4, 29);
    c.moveTo(closeX + 4, 21);
    c.lineTo(closeX - 4, 29);
    c.stroke();
    c.fillStyle = colors.bar;
    c.fillRect(0, TAB_ROW, width, BAR_ROW);
  }
  const middle = height - BAR_ROW / 2;
  const start = tabs ? 26 : 104;
  c.strokeStyle = colors.soft;
  c.lineWidth = 2;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  for (const [x, side] of [[start, 1], [start + 28, -1]] as const) {
    c.moveTo(x + 3 * side, middle - 6);
    c.lineTo(x - 3 * side, middle);
    c.lineTo(x + 3 * side, middle + 6);
  }
  c.stroke();
  const field = start + 54;
  block(field, middle - 16, width - field - 22, 32, 10, colors.field);
  c.font = "400 15px system-ui, sans-serif";
  c.fillStyle = colors.text;
  c.fillText(fitText(c, address, width - field - 54), field + 16, middle + 1);
}

/** The screenshot with rounded corners and, if asked for, a window bar on top. */
export function drawCard(
  context: CanvasRenderingContext2D,
  rect: Rect,
  options: {
    picture: HTMLCanvasElement;
    /** Part of the picture to show, in its own pixels. */
    view: { top: number; height: number };
    radius: number;
    border: boolean;
    chrome: WindowChrome | null;
  },
) {
  const { picture, view, chrome } = options;
  const scale = rect.width / picture.width;
  const unit = chromeUnit(picture.width, view.height) * scale;
  const bar = chromeHeight(chrome) * unit;
  context.save();
  roundedRect(context, rect, options.radius);
  context.clip();
  context.drawImage(picture, 0, view.top, picture.width, view.height, rect.x, rect.y + bar, rect.width, rect.height - bar);
  if (chrome) {
    context.save();
    context.translate(rect.x, rect.y);
    context.scale(unit, unit);
    drawChrome(context, rect.width / unit, chrome);
    context.restore();
  }
  context.restore();
  if (options.border) {
    roundedRect(context, { x: rect.x + 0.5, y: rect.y + 0.5, width: rect.width - 1, height: rect.height - 1 }, options.radius);
    context.strokeStyle = "rgb(36 26 32 / 0.25)";
    context.lineWidth = 1;
    context.stroke();
  }
}
