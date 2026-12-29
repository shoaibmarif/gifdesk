import { context2d, makeCanvas } from "../../lib/export/canvas.ts";
import { openGifEncoder } from "../../lib/gif/client.ts";

/** Boat at dusk: soft shading like a filmed clip, which is what makes real GIFs heavy. */
export async function duskGif(): Promise<File> {
  const [width, height, frames] = [480, 270, 24];
  const canvas = makeCanvas(width, height);
  const c = context2d(canvas, { willReadFrequently: true });
  const encoder = await openGifEncoder({ width, height });
  const turn = Math.PI * 2;
  for (let i = 0; i < frames; i++) {
    const t = i / frames;
    const sky = c.createLinearGradient(0, 0, 0, 180);
    [["#31306b", 0], ["#b2527f", 0.6], ["#ffc27a", 1]].forEach(([color, stop]) => sky.addColorStop(Number(stop), String(color)));
    c.fillStyle = sky;
    c.fillRect(0, 0, width, 180);
    const glow = c.createRadialGradient(330, 150, 6, 330, 150, 120 + 12 * Math.sin(t * turn));
    glow.addColorStop(0, "#fff3c4");
    glow.addColorStop(0.2, "#ffd98acc");
    glow.addColorStop(1, "#ffd98a00");
    c.fillStyle = glow;
    c.fillRect(0, 0, width, 180);
    c.fillStyle = "#4b3763";
    c.beginPath();
    c.moveTo(0, 180);
    for (let x = 0; x <= width; x += 6) c.lineTo(x, 150 - 24 * Math.sin(x / 70) - 10 * Math.sin(x / 23));
    c.lineTo(width, 180);
    c.fill();
    const sea = c.createLinearGradient(0, 180, 0, height);
    sea.addColorStop(0, "#e08a78");
    sea.addColorStop(1, "#27315f");
    c.fillStyle = sea;
    c.fillRect(0, 180, width, 90);
    for (let row = 0; row < 14; row++) {
      c.fillStyle = `rgba(255, 226, 170, ${0.5 - row * 0.03})`;
      for (let n = -1; n < 6; n++) c.fillRect(n * 96 + ((row * 37) % 96) + 14 * Math.sin((t + row / 7) * turn), 184 + row * 6, 26 + row * 2, 1.5);
    }
    c.save();
    c.translate(170 + 26 * Math.sin(t * turn), 204 + 3 * Math.sin(t * turn * 2));
    c.rotate(0.05 * Math.sin(t * turn * 2));
    c.fillStyle = "#fff0d9";
    c.beginPath();
    c.moveTo(0, -76);
    c.lineTo(44, -12);
    c.lineTo(0, -12);
    c.fill();
    c.fillStyle = "#ff4f79";
    c.beginPath();
    c.moveTo(-5, -64);
    c.lineTo(-34, -12);
    c.lineTo(-5, -12);
    c.fill();
    c.fillStyle = "#241a20";
    c.beginPath();
    c.moveTo(-46, -6);
    c.lineTo(52, -6);
    c.lineTo(34, 14);
    c.lineTo(-32, 14);
    c.fill();
    c.restore();
    await encoder.addFrame(c.getImageData(0, 0, width, height).data, 8);
  }
  return new File([await encoder.finish()], "sample-boat.gif", { type: "image/gif" });
}
