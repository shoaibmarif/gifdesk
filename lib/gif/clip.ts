import { context2d, makeCanvas } from "../export/canvas.ts";
import { compositeFrames, decodeGif, isGif, rawFrame, type Gif } from "./decode.ts";
import { delaysMs } from "./frames.ts";

export interface GifDoc {
  id: string;
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
  gif: Gif;
}

export async function readGif(file: File): Promise<GifDoc> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    return { id: crypto.randomUUID(), name: file.name, bytes, gif: decodeGif(bytes) };
  } catch (error) {
    throw new Error(`"${file.name}": ${error instanceof Error ? error.message : "this file could not be opened."}`);
  }
}

export type FrameMode = "composite" | "raw";

/** An animation whose frames can be walked one at a time, so only one full picture is in memory. */
export interface Clip {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Milliseconds, one per frame. */
  delays: number[];
  /** Raw changed parts exist only in GIF files. */
  hasRaw: boolean;
  truncated: boolean;
  /** Calls `visit` for each wanted frame in order. The canvas is reused. */
  walk(mode: FrameMode, wanted: ReadonlySet<number>, visit: (canvas: HTMLCanvasElement, index: number) => Promise<void> | void): Promise<void>;
}

function gifClip({ id, name, gif }: GifDoc): Clip {
  return {
    id,
    name,
    width: gif.width,
    height: gif.height,
    delays: delaysMs(gif),
    hasRaw: true,
    truncated: gif.truncated,
    async walk(mode, wanted, visit) {
      const canvas = makeCanvas(gif.width, gif.height);
      const context = context2d(canvas);
      if (mode === "raw") {
        for (const [index, frame] of gif.frames.entries()) {
          if (!wanted.has(index)) continue;
          context.clearRect(0, 0, gif.width, gif.height);
          context.putImageData(new ImageData(new Uint8ClampedArray(rawFrame(frame)), frame.width, frame.height), frame.x, frame.y);
          await visit(canvas, index);
        }
        return;
      }
      const last = Math.max(...wanted);
      let index = 0;
      for (const pixels of compositeFrames(gif)) {
        if (wanted.has(index)) {
          context.putImageData(new ImageData(pixels, gif.width, gif.height), 0, 0);
          await visit(canvas, index);
        }
        if (++index > last) return;
      }
    },
  };
}

async function webpClip(name: string, data: ArrayBuffer): Promise<Clip> {
  if (typeof ImageDecoder === "undefined") {
    throw new Error("This browser cannot split animated WebP files. Try a current Chrome, Edge or Firefox, or use a GIF.");
  }
  const each = async (visit: (frame: VideoFrame, index: number) => Promise<void> | void, wanted?: ReadonlySet<number>) => {
    const decoder = new ImageDecoder({ data, type: "image/webp" });
    try {
      await decoder.tracks.ready;
      await decoder.completed;
      const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
      for (let i = 0; i < count; i++) {
        if (wanted && !wanted.has(i)) continue;
        const { image } = await decoder.decode({ frameIndex: i });
        try {
          await visit(image, i);
        } finally {
          image.close();
        }
      }
    } finally {
      decoder.close();
    }
  };
  const delays: number[] = [];
  let [width, height] = [0, 0];
  try {
    await each((frame) => {
      delays.push(Math.round((frame.duration ?? 0) / 1000));
      width = frame.displayWidth;
      height = frame.displayHeight;
    });
  } catch {
    throw new Error(`"${name}" could not be opened. It may be damaged or not a WebP picture.`);
  }
  if (!delays.length) throw new Error(`"${name}" has no frames.`);
  return {
    id: crypto.randomUUID(),
    name,
    width,
    height,
    delays,
    hasRaw: false,
    truncated: false,
    async walk(_mode, wanted, visit) {
      const canvas = makeCanvas(width, height);
      const context = context2d(canvas);
      await each(async (frame, index) => {
        context.clearRect(0, 0, width, height);
        context.drawImage(frame, 0, 0);
        await visit(canvas, index);
      }, wanted);
    },
  };
}

export async function openClip(file: File): Promise<Clip> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isWebp = new TextDecoder("latin1").decode(head.subarray(8, 12)) === "WEBP";
  if (isWebp && !isGif(head)) return webpClip(file.name, await file.arrayBuffer());
  return gifClip(await readGif(file));
}
