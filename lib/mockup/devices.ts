import { fitRect, roundedRect, type Rect } from "../export/canvas.ts";
import { coverTop, isDark } from "./geometry.ts";

export type DeviceKind = "phone" | "tablet" | "laptop" | "desktop" | "watch";
export type Cutout = "notch" | "punch" | "flat";
export type FrameColor = keyof typeof FRAMES;

/** Original generic shapes. They are not drawn after any maker's product. */
const FRAMES = {
  graphite: { main: "#3a3c44", light: "#6a6d78", dark: "#22232a" },
  silver: { main: "#c6c9d0", light: "#eceef1", dark: "#9a9da7" },
  white: { main: "#f3f3f6", light: "#ffffff", dark: "#d3d4dc" },
  pink: { main: "#ff4f79", light: "#ff8fa9", dark: "#d63560" },
  mint: { main: "#b8f2dc", light: "#e0fbf1", dark: "#84cdb2" },
};
export const FRAME_COLORS = Object.keys(FRAMES) as FrameColor[];

export interface DeviceShape {
  width: number;
  height: number;
  body: Rect;
  bodyRadius: number;
  screen: Rect;
  screenRadius: number;
}

const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

function upright(kind: DeviceKind, cutout: Cutout): DeviceShape {
  if (kind === "phone") {
    return cutout === "flat"
      ? { width: 440, height: 892, body: rect(4, 0, 432, 892), bodyRadius: 44, screen: rect(20, 46, 400, 800), screenRadius: 8 }
      : { width: 440, height: 892, body: rect(4, 0, 432, 892), bodyRadius: 60, screen: rect(20, 16, 400, 860), screenRadius: 46 };
  }
  if (kind === "tablet") return { width: 846, height: 1140, body: rect(3, 0, 840, 1140), bodyRadius: 46, screen: rect(33, 30, 780, 1080), screenRadius: 16 };
  if (kind === "laptop") return { width: 1520, height: 884, body: rect(100, 0, 1320, 850), bodyRadius: 26, screen: rect(120, 22, 1280, 800), screenRadius: 6 };
  if (kind === "desktop") return { width: 1640, height: 1080, body: rect(0, 0, 1640, 944), bodyRadius: 22, screen: rect(20, 20, 1600, 900), screenRadius: 6 };
  return { width: 428, height: 770, body: rect(0, 150, 420, 470), bodyRadius: 104, screen: rect(24, 174, 372, 422), screenRadius: 80 };
}

export const canTurn = (kind: DeviceKind) => kind === "phone" || kind === "tablet";

/** Size and screen area of a device in drawing units; sideways puts the top edge on the left. */
export function deviceShape(kind: DeviceKind, cutout: Cutout = "punch", sideways = false): DeviceShape {
  const shape = upright(kind, cutout);
  if (!sideways || !canTurn(kind)) return shape;
  const turn = (r: Rect) => rect(r.y, shape.width - r.x - r.width, r.height, r.width);
  return { ...shape, width: shape.height, height: shape.width, body: turn(shape.body), screen: turn(shape.screen) };
}

export interface DeviceLook {
  kind: DeviceKind;
  cutout: Cutout;
  sideways: boolean;
  color: FrameColor;
  fit: "cover" | "contain";
  /** Colour behind a screenshot that does not fill the screen. */
  fill: string;
  /** 0..30 percent */
  reflection: number;
  /** Colour of the clean status bar, or null for none. */
  statusBar: string | null;
}

/** Draws the device from 0,0 in the units of deviceShape. */
export function drawDevice(c: CanvasRenderingContext2D, look: DeviceLook, picture: HTMLCanvasElement) {
  const { kind, cutout } = look;
  const base = upright(kind, cutout);
  const shape = deviceShape(kind, cutout, look.sideways);
  const colors = FRAMES[look.color];
  const shine = (x0: number, y0: number, x1: number, y1: number) => {
    const fill = c.createLinearGradient(x0, y0, x1, y1);
    fill.addColorStop(0, colors.light);
    fill.addColorStop(0.12, colors.main);
    fill.addColorStop(0.88, colors.main);
    fill.addColorStop(1, colors.dark);
    return fill;
  };
  const block = (r: Rect, radius: number | number[], fill: string | CanvasGradient) => {
    roundedRect(c, r, radius);
    c.fillStyle = fill;
    c.fill();
  };
  const turned = (draw: () => void) => {
    c.save();
    if (shape.width !== base.width) c.transform(0, -1, 1, 0, 0, base.width);
    draw();
    c.restore();
  };

  turned(() => {
    const { body, bodyRadius } = base;
    if (kind === "phone") {
      block(rect(0, 190, 8, 90), 3, colors.dark);
      block(rect(432, 170, 8, 62), 3, colors.dark);
      block(rect(432, 250, 8, 62), 3, colors.dark);
    } else if (kind === "tablet") block(rect(838, 120, 8, 80), 3, colors.dark);
    else if (kind === "watch") {
      block(rect(66, 0, 288, 230), [36, 36, 0, 0], shine(66, 0, 354, 0));
      block(rect(66, 540, 288, 230), [0, 0, 36, 36], shine(66, 0, 354, 0));
      block(rect(412, 290, 16, 56), 5, colors.dark);
      block(rect(412, 410, 16, 56), 5, colors.dark);
    } else if (kind === "desktop") {
      block(rect(710, 930, 220, 134), 0, shine(710, 0, 930, 0));
      block(rect(560, 1056, 520, 24), [12, 12, 4, 4], shine(0, 1056, 0, 1080));
    }
    block(body, bodyRadius, shine(body.x, body.y, body.x + body.width, body.y + body.height));
    const band = kind === "watch" ? 8 : 5;
    block(rect(body.x + band, body.y + band, body.width - 2 * band, body.height - 2 * band), bodyRadius - band, "#101116");
    if (kind === "laptop") {
      block(rect(0, 846, 1520, 38), [4, 4, 26, 26], shine(0, 846, 0, 884));
      block(rect(660, 846, 200, 12), [0, 0, 10, 10], colors.dark);
    }
  });

  const { screen } = shape;
  c.save();
  roundedRect(c, screen, shape.screenRadius);
  c.clip();
  c.fillStyle = look.fill;
  c.fillRect(screen.x, screen.y, screen.width, screen.height);
  const place = look.fit === "cover" ? coverTop(picture.width, picture.height, screen) : fitRect(picture.width, picture.height, screen, "contain");
  c.drawImage(picture, place.x, place.y, place.width, place.height);
  if (look.statusBar && canTurn(kind)) drawStatusBar(c, screen, look.statusBar);
  if (look.reflection) {
    const glare = c.createLinearGradient(screen.x, screen.y, screen.x + screen.width, screen.y + screen.height * 0.6);
    glare.addColorStop(0, `rgb(255 255 255 / ${look.reflection / 100})`);
    glare.addColorStop(1, `rgb(255 255 255 / ${look.reflection / 400})`);
    c.fillStyle = glare;
    c.beginPath();
    c.moveTo(screen.x, screen.y);
    c.lineTo(screen.x + screen.width * 0.85, screen.y);
    c.lineTo(screen.x + screen.width * 0.25, screen.y + screen.height);
    c.lineTo(screen.x, screen.y + screen.height);
    c.fill();
  }
  c.restore();

  if (kind === "phone" && cutout !== "flat")
    turned(() => {
      if (cutout === "notch") block(rect(150, 12, 140, 34), [0, 0, 18, 18], "#101116");
      else block(rect(209, 29, 22, 22), 11, "#101116");
    });
}

function drawStatusBar(c: CanvasRenderingContext2D, screen: Rect, color: string) {
  const ink = isDark(color) ? "#ffffff" : "#16171c";
  const [right, middle] = [screen.x + screen.width - 34, screen.y + 25];
  c.fillStyle = color;
  c.fillRect(screen.x, screen.y, screen.width, 48);
  c.fillStyle = ink;
  c.font = "600 17px system-ui, sans-serif";
  c.textBaseline = "middle";
  c.textAlign = "left";
  c.fillText("10:24", screen.x + 34, middle);
  for (let i = 0; i < 4; i++) c.fillRect(right - 62 + i * 6, middle + 6 - (i + 1) * 3, 4, (i + 1) * 3);
  roundedRect(c, rect(right - 30, middle - 6, 26, 12), 3);
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  c.stroke();
  c.fillRect(right - 27.5, middle - 3.5, 17, 7);
  c.fillRect(right - 2.5, middle - 2.5, 2, 5);
}
