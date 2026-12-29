export type CropRatio = "none" | "free" | "1:1" | "4:5" | "16:9";

/** A crop box as shares (0..1) of the picture. */
export interface Crop {
  ratio: CropRatio;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const NO_CROP: Crop = { ratio: "none", x: 0, y: 0, width: 1, height: 1 };
const RATIO: Partial<Record<CropRatio, number>> = { "1:1": 1, "4:5": 4 / 5, "16:9": 16 / 9 };
const SMALLEST = 0.05;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keeps the box inside a picture of this size and in its fixed shape. */
export function fitCrop(crop: Crop, pictureWidth: number, pictureHeight: number): Crop {
  if (crop.ratio === "none") return NO_CROP;
  const ratio = RATIO[crop.ratio];
  let width = clamp(crop.width, SMALLEST, 1);
  let height = clamp(crop.height, SMALLEST, 1);
  if (ratio) {
    const tall = pictureWidth / pictureHeight / ratio;
    width = Math.min(width, 1 / tall);
    height = width * tall;
  }
  return { ratio: crop.ratio, width, height, x: clamp(crop.x, 0, 1 - width), y: clamp(crop.y, 0, 1 - height) };
}

/** The largest centred box of a shape. "free" starts a little inside the edges. */
export function startCrop(ratio: CropRatio, pictureWidth: number, pictureHeight: number): Crop {
  const side = ratio === "free" ? 0.8 : 1;
  const box = fitCrop({ ratio, x: 0, y: 0, width: side, height: side }, pictureWidth, pictureHeight);
  return { ...box, x: (1 - box.width) / 2, y: (1 - box.height) / 2 };
}
