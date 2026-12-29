import { context2d, fromCanvas, loadImage, makeCanvas, safeScale, type LoadedImage } from "./canvas.ts";

/**
 * Like loadImage, but keeps every pixel the browser can hold. loadImage stops at 4096 px on the long
 * side, which would shrink a long screenshot to an unreadable width.
 */
export async function loadFullSize(file: File): Promise<LoadedImage> {
  const image = await loadImage(file, file.name);
  if (image.width === image.originalWidth) return image;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = safeScale(bitmap.width, bitmap.height);
  const source = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  context2d(source).drawImage(bitmap, 0, 0, source.width, source.height);
  bitmap.close();
  return { ...fromCanvas(source, file.name), originalWidth: image.originalWidth, originalHeight: image.originalHeight };
}

/** Looks at a small copy, which is enough to notice a cut-out or a soft shadow. */
export function hasClearPixels({ source }: LoadedImage) {
  const small = makeCanvas(200, 200);
  const c = context2d(small, { willReadFrequently: true });
  c.drawImage(source, 0, 0, 200, 200);
  return c.getImageData(0, 0, 200, 200).data.some((value, i) => i % 4 === 3 && value < 250);
}
