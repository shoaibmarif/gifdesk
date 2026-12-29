import { context2d, makeCanvas, roundedRect } from "../../lib/export/canvas.ts";

/** One drawn mug in five colours. */
export const productFrames = () =>
  ["#ff4f79", "#0b7a5c", "#f2a93b", "#3f6fd8", "#7a4bd1"].map((color) => {
    const canvas = makeCanvas(480, 480);
    const c = context2d(canvas);
    c.fillStyle = "#f7efe6";
    c.fillRect(0, 0, 480, 480);
    c.fillStyle = "#e6d8c8";
    c.fillRect(0, 350, 480, 130);
    c.fillStyle = "#00000022";
    c.beginPath();
    c.ellipse(235, 372, 125, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 26;
    c.beginPath();
    c.arc(322, 245, 48, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.fillStyle = color;
    roundedRect(c, { x: 140, y: 140, width: 185, height: 232 }, [12, 12, 36, 36]);
    c.fill();
    c.fillStyle = "#ffffff3d";
    roundedRect(c, { x: 162, y: 168, width: 20, height: 160 }, 10);
    c.fill();
    return canvas;
  });
