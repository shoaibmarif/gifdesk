import { context2d, fromCanvas, makeCanvas, roundedRect, type LoadedImage } from "../../lib/export/canvas.ts";

export type SceneName = "hills" | "sea" | "tea" | "city" | "kite" | "sweets";

/** Pictures drawn in code, so every tool opens with a working example and no stock photos. */
export function sampleScene(scene: SceneName, width = 1200, height = 900): LoadedImage {
  const canvas = makeCanvas(width, height);
  const c = context2d(canvas);
  const sky = (top: string, bottom: string) => {
    const fill = c.createLinearGradient(0, 0, 0, height);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    c.fillStyle = fill;
    c.fillRect(0, 0, width, height);
  };
  const disc = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x * width, y * height, r * Math.min(width, height), 0, Math.PI * 2);
    c.fill();
  };
  const wave = (base: number, swing: number, cycles: number, phase: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, height);
    for (let x = 0; x <= width; x += 6) c.lineTo(x, height * (base + swing * Math.sin((x / width) * Math.PI * 2 * cycles + phase)));
    c.lineTo(width, height);
    c.fill();
  };
  const box = (x: number, y: number, w: number, h: number, color: string, radius = 0) => {
    c.fillStyle = color;
    c.beginPath();
    roundedRect(c, { x: x * width, y: y * height, width: w * width, height: h * height }, radius);
    c.fill();
  };
  if (scene === "hills") {
    sky("#ffd7a8", "#ff8fa8");
    disc(0.72, 0.3, 0.13, "#fff3d6");
    wave(0.6, 0.06, 1, 0.4, "#c96a8a");
    wave(0.7, 0.07, 1.4, 2, "#7d4a77");
    wave(0.84, 0.05, 1.1, 4, "#3f2a4d");
  } else if (scene === "sea") {
    sky("#9fe3ee", "#e9fbf4");
    disc(0.25, 0.25, 0.1, "#ffe08a");
    wave(0.55, 0.01, 3, 0, "#3aa6b9");
    wave(0.68, 0.015, 4, 1, "#23869b");
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(width * 0.62, height * 0.28);
    c.lineTo(width * 0.62, height * 0.56);
    c.lineTo(width * 0.78, height * 0.56);
    c.fill();
    box(0.54, 0.575, 0.26, 0.045, "#d9483b", height * 0.02);
    wave(0.86, 0.02, 2, 2, "#f6dfae");
  } else if (scene === "tea") {
    sky("#f7e7d3", "#eccfa8");
    box(0, 0.7, 1, 0.3, "#a8623d");
    c.strokeStyle = "#0b7a5c";
    c.lineWidth = height * 0.045;
    c.beginPath();
    c.arc(width * 0.65, height * 0.5, height * 0.09, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    box(0.36, 0.36, 0.29, 0.34, "#0f8f6c", height * 0.05);
    box(0.36, 0.36, 0.29, 0.07, "#c98352", height * 0.03);
    box(0.29, 0.7, 0.43, 0.035, "#0b5e48", height * 0.02);
    c.strokeStyle = "#ffffffb0";
    c.lineWidth = height * 0.012;
    for (const x of [0.44, 0.5, 0.56]) {
      c.beginPath();
      c.moveTo(width * x, height * 0.31);
      c.bezierCurveTo(width * (x - 0.03), height * 0.24, width * (x + 0.03), height * 0.2, width * x, height * 0.12);
      c.stroke();
    }
  } else if (scene === "city") {
    sky("#2b2350", "#f07f7f");
    disc(0.8, 0.2, 0.07, "#fff4d8");
    const heights = [0.4, 0.58, 0.34, 0.66, 0.48, 0.3, 0.55, 0.42];
    heights.forEach((tall, i) => {
      box(i / 8, 1 - tall, 1 / 8 + 0.002, tall, i % 2 ? "#1d1733" : "#2a2046");
      for (let r = 0; r < tall * 14 - 1; r++) for (let k = 0; k < 3; k++) if ((i * 7 + r * 3 + k * 5) % 4) box(i / 8 + 0.018 + k * 0.034, 1 - tall + 0.03 + r * 0.07, 0.018, 0.028, "#ffd479");
    });
  } else if (scene === "kite") {
    sky("#7cc8f5", "#dff4ff");
    disc(0.2, 0.72, 0.09, "#ffffff");
    disc(0.29, 0.69, 0.12, "#ffffff");
    disc(0.39, 0.73, 0.08, "#ffffff");
    c.save();
    c.translate(width * 0.62, height * 0.36);
    c.rotate(0.35);
    const s = Math.min(width, height) * 0.2;
    [["#ff4f79", -1, 0], ["#ffd24d", 1, 0], ["#0b7a5c", -1, 1], ["#7a4bd1", 1, 1]].forEach(([color, side, lower]) => {
      c.fillStyle = color as string;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo((side as number) * s * 0.75, 0);
      c.lineTo(0, lower ? s * 1.3 : -s);
      c.fill();
    });
    c.restore();
    c.strokeStyle = "#444";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(width * 0.58, height * 0.6);
    c.quadraticCurveTo(width * 0.42, height * 0.72, width * 0.5, height);
    c.stroke();
  } else {
    sky("#fbe3ea", "#f7c9d6");
    disc(0.5, 0.52, 0.4, "#ffffff");
    disc(0.5, 0.52, 0.34, "#f3eef6");
    const colors = ["#ff9f45", "#8ccf7e", "#f7d44c", "#d9776a", "#ff9f45", "#c08be0", "#f7d44c"];
    colors.forEach((color, i) => {
      const angle = (i / 6) * Math.PI * 2;
      const r = i === 6 ? 0 : 0.2;
      const across = Math.min(width, height);
      disc(0.5 + (r * across * Math.cos(angle)) / width, 0.52 + (r * across * Math.sin(angle)) / height, 0.085, color);
      disc(0.49 + (r * across * Math.cos(angle)) / width, 0.5 + (r * across * Math.sin(angle)) / height, 0.018, "#ffffff90");
    });
  }
  return fromCanvas(canvas, `sample-${scene}.png`);
}

export const sampleSet = (count: number) =>
  (["hills", "sea", "tea", "city", "kite", "sweets"] as const).slice(0, count).map((scene) => sampleScene(scene));

/** A made-up shop dashboard, for the screenshot and mockup tools. */
export function sampleScreenshot(width = 1280, height = 800): LoadedImage {
  const canvas = makeCanvas(width, height);
  const c = context2d(canvas);
  const u = Math.min(width / 1280, 1.4);
  const box = (x: number, y: number, w: number, h: number, color: string, radius = 0) => {
    c.fillStyle = color;
    c.beginPath();
    roundedRect(c, { x, y, width: w, height: h }, radius);
    c.fill();
  };
  const text = (value: string, x: number, y: number, size: number, color: string, weight = 400) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px system-ui, sans-serif`;
    c.fillText(value, x, y);
  };
  const phone = width < height;
  const k = phone ? width / 400 : u;
  const side = phone ? 0 : 220 * k;
  box(0, 0, width, height, "#f6f7fb");
  if (side) {
    box(0, 0, side, height, "#20243a");
    text("Rang Store", 28 * k, 52 * k, 22 * k, "#ffffff", 600);
    ["Orders", "Products", "Customers", "Reports"].forEach((item, i) => {
      if (!i) box(14 * k, 82 * k, side - 28 * k, 42 * k, "#343a5c", 8 * k);
      text(item, 30 * k, (110 + i * 50) * k, 16 * k, i ? "#aab0cf" : "#ffffff");
    });
  }
  const left = side + 28 * k;
  const room = width - left - 28 * k;
  text("Orders this week", left, 56 * k, 26 * k, "#20243a", 600);
  const across = phone ? 1 : 3;
  const cardW = (room - 18 * k * (across - 1)) / across;
  [["New orders", "128", "#ff4f79"], ["Ready to ship", "41", "#0b7a5c"], ["Returned", "3", "#d28a1e"]].slice(0, phone ? 2 : 3).forEach(([name = "", value = "", color = ""], i) => {
    const x = left + (phone ? 0 : i * (cardW + 18 * k));
    const y = 84 * k + (phone ? i * 118 * k : 0);
    box(x, y, cardW, 100 * k, "#ffffff", 12 * k);
    box(x, y, 6 * k, 100 * k, color, 3 * k);
    text(name, x + 24 * k, y + 36 * k, 15 * k, "#6b7090");
    text(value, x + 24 * k, y + 76 * k, 32 * k, "#20243a", 700);
  });
  const top = (phone ? 330 : 210) * k;
  const chartH = phone ? 200 * k : Math.min(260 * k, height * 0.4);
  box(left, top, room, chartH, "#ffffff", 12 * k);
  const bars = [0.4, 0.65, 0.5, 0.8, 0.6, 0.95, 0.72];
  bars.forEach((tall, i) => {
    const w = room / 7;
    const h = tall * (chartH - 60 * k);
    box(left + i * w + w * 0.25, top + chartH - 24 * k - h, w * 0.5, h, i === 5 ? "#ff4f79" : "#f9c3d1", 6 * k);
  });
  for (let y = top + chartH + 18 * k, i = 0; y + 54 * k < height; y += 62 * k, i++) {
    box(left, y, room, 52 * k, "#ffffff", 10 * k);
    text(`Order ${1042 + i}`, left + 20 * k, y + 32 * k, 15 * k, "#20243a", 600);
    text(i % 2 ? "Packed" : "Paid", left + room - 90 * k, y + 32 * k, 15 * k, "#0b7a5c", 600);
  }
  return fromCanvas(canvas, "sample-screenshot.png");
}

/** One frame (t from 0 to 1) of a short looping scene, for the GIF tools. */
export function sampleFrame(t: number, width = 320, height = 240): HTMLCanvasElement {
  const canvas = makeCanvas(width, height);
  const c = context2d(canvas);
  c.fillStyle = "#fff0d9";
  c.fillRect(0, 0, width, height);
  c.fillStyle = "#7fd1ae";
  c.fillRect(0, height * 0.82, width, height * 0.18);
  const r = height * 0.13;
  const lift = Math.abs(Math.sin(t * Math.PI * 2));
  const x = width * (0.5 + 0.3 * Math.sin(t * Math.PI * 2));
  c.fillStyle = "#00000022";
  c.beginPath();
  c.ellipse(x, height * 0.84, r * (1.1 - lift * 0.5), r * 0.22, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ff4f79";
  c.beginPath();
  c.arc(x, height * 0.82 - r - lift * height * 0.45, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffffaa";
  c.beginPath();
  c.arc(x - r * 0.35, height * 0.82 - r * 1.35 - lift * height * 0.45, r * 0.2, 0, Math.PI * 2);
  c.fill();
  return canvas;
}

/** The sample scene as a real GIF file, encoded on this device. */
export async function sampleGif(frames = 24, width = 320, height = 240): Promise<File> {
  const { openGifEncoder } = await import("../../lib/gif/client.ts");
  const encoder = await openGifEncoder({ width, height });
  for (let i = 0; i < frames; i++) {
    const frame = context2d(sampleFrame(i / frames, width, height)).getImageData(0, 0, width, height);
    await encoder.addFrame(frame.data, 5);
  }
  return new File([await encoder.finish()], "sample-ball.gif", { type: "image/gif" });
}
