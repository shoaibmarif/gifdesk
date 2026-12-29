export type ImageFormat = "png" | "jpg" | "webp";
export const MIME: Record<ImageFormat, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LoadedImage {
  id: string;
  name: string;
  /** Upright pixels, at most MAX_SIDE on the long side. */
  source: HTMLCanvasElement;
  width: number;
  height: number;
  /** Size of the file before it was scaled down for memory. */
  originalWidth: number;
  originalHeight: number;
}

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.avif,.gif,.heic,.heif";
export const MAX_SIDE = 4096;
/** Older iOS versions return a blank canvas above 16.7 million pixels; desktop browsers take far more. */
export const maxCanvasArea = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) ? 16_777_216 : 120_000_000);
export const HEIC_MESSAGE = "is a HEIC photo, which this browser cannot open. Convert it to JPG first, then add it here.";

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const context = canvas.getContext("2d", options);
  if (!context) throw new Error("The browser ran out of memory for this picture. Try a smaller size.");
  context.imageSmoothingQuality = "high";
  return context;
}

/** Largest scale (1 or less) that keeps a canvas inside what this browser can draw. */
export function safeScale(width: number, height: number) {
  return Math.min(1, Math.sqrt(maxCanvasArea() / (width * height)), 16_384 / Math.max(width, height));
}

/** Opens a picture upright (camera rotation applied). Throws an Error with a message fit for the user. */
export async function loadImage(file: Blob, name = "image"): Promise<LoadedImage> {
  if (/\.hei[cf]$/i.test(name) || /hei[cf]/.test(file.type)) {
    const direct = await createImageBitmap(file).catch(() => null);
    if (!direct) throw new Error(`"${name}" ${HEIC_MESSAGE}`);
    direct.close();
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`"${name}" could not be opened. It may be damaged or not a picture.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const source = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  context2d(source).drawImage(bitmap, 0, 0, source.width, source.height);
  const image = fromCanvas(source, name);
  image.originalWidth = bitmap.width;
  image.originalHeight = bitmap.height;
  bitmap.close();
  return image;
}

/** Loads several files; pictures that fail are reported, the rest still open. */
export async function loadImages(files: File[]) {
  const images: LoadedImage[] = [];
  const errors: string[] = [];
  for (const file of files) {
    try {
      images.push(await loadImage(file, file.name));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  return { images, errors };
}

export function fromCanvas(source: HTMLCanvasElement, name: string): LoadedImage {
  return {
    id: crypto.randomUUID(),
    name,
    source,
    width: source.width,
    height: source.height,
    originalWidth: source.width,
    originalHeight: source.height,
  };
}

/** JPG has no transparency, so clear pixels become the matte colour instead of black. */
export async function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat, quality = 90, matte = "#ffffff"): Promise<Blob> {
  let source = canvas;
  if (format === "jpg") {
    source = makeCanvas(canvas.width, canvas.height);
    const context = context2d(source);
    context.fillStyle = matte;
    context.fillRect(0, 0, source.width, source.height);
    context.drawImage(canvas, 0, 0);
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    source.toBlob(resolve, MIME[format], format === "png" ? undefined : quality / 100),
  );
  if (!blob) throw new Error("The browser could not save a picture this large. Try a smaller size.");
  if (blob.type !== MIME[format]) throw new Error("This browser cannot save WebP. Choose PNG or JPG.");
  return blob;
}

/** Safari only allows the copy when the promise is created inside the click, so pass the work, not the result. */
export async function copyCanvas(render: () => HTMLCanvasElement | Promise<HTMLCanvasElement>) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("This browser cannot copy pictures. Use the download button instead.");
  }
  const png = Promise.resolve(render()).then((canvas) => canvasToBlob(canvas, "png"));
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

export interface Background {
  type: "solid" | "gradient" | "none";
  color: string;
  color2: string;
  /** Degrees, 0 = left to right. */
  angle: number;
}

export function paintBackground(context: CanvasRenderingContext2D, background: Background, width: number, height: number) {
  if (background.type === "none") return;
  context.save();
  if (background.type === "gradient") {
    const angle = (background.angle * Math.PI) / 180;
    const reach = (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2;
    const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    const gradient = context.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
    gradient.addColorStop(0, background.color);
    gradient.addColorStop(1, background.color2);
    context.fillStyle = gradient;
  } else context.fillStyle = background.color;
  context.fillRect(0, 0, width, height);
  context.restore();
}

export function roundedRect(context: CanvasRenderingContext2D, rect: Rect, radius: number | number[]) {
  const limit = Math.min(rect.width, rect.height) / 2;
  context.beginPath();
  context.roundRect(rect.x, rect.y, rect.width, rect.height, Array.isArray(radius) ? radius.map((r) => Math.min(r, limit)) : Math.min(radius, limit));
}

/** Where to draw an image so it covers (or fits inside) a box, centred. */
export function fitRect(width: number, height: number, box: Rect, mode: "cover" | "contain"): Rect {
  const scale = Math[mode === "cover" ? "max" : "min"](box.width / width, box.height / height);
  return {
    x: box.x + (box.width - width * scale) / 2,
    y: box.y + (box.height - height * scale) / 2,
    width: width * scale,
    height: height * scale,
  };
}

/** Breaks text into lines no wider than maxWidth; long single words are split. */
export function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(?<=\s)/)) {
      if (context.measureText((line + word).trimEnd()).width <= maxWidth) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = "";
      for (const char of word) {
        if (line && context.measureText(line + char).width > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** True for right-to-left scripts, judged by the first letter that has a direction. */
export const isRtl = (text: string) => /^[^A-Za-z\u00C0-\u024F\u0400-\u04FF]*[\u0590-\u08FF\uFB1D-\uFEFC]/.test(text);
