import { CancelledError } from "../gif/client.ts";

/** A video that can be read one picture at a time. Reads wait for each other, so previews and exports never clash. */
export interface Clip {
  name: string;
  width: number;
  height: number;
  /** Seconds. */
  duration: number;
  read: <T>(time: number, draw: (picture: CanvasImageSource) => T, signal?: AbortSignal) => Promise<T>;
  close: () => void;
}

const BROKEN = "This browser cannot open this video. The file may be damaged, or its format is not supported. Save it as MP4 (H.264) and try again.";
const HEVC = "This video uses a codec your browser cannot play (HEVC). Save it as MP4 (H.264) on your phone, or open this page in Safari.";

function next(video: HTMLVideoElement, name: "loadedmetadata" | "seeked" | "loadeddata") {
  return new Promise<void>((resolve, reject) => {
    const done = (error?: Error) => {
      clearTimeout(timer);
      video.removeEventListener(name, good);
      video.removeEventListener("error", bad);
      if (error) reject(error);
      else resolve();
    };
    const good = () => done();
    const bad = () => done(new Error(BROKEN));
    const timer = setTimeout(() => done(new Error("Reading this video took too long. Try a shorter or smaller file.")), 20000);
    video.addEventListener(name, good);
    video.addEventListener("error", bad);
  });
}

/** Looks for the HEVC marker where MP4 and MOV files keep their track list: near the start or the end. */
async function isHevc(file: File) {
  const parts = await Promise.all([file.slice(0, 1 << 20), file.slice(-(1 << 20))].map((part) => part.arrayBuffer()));
  return parts.some((part) => /hvc1|hev1/.test(new TextDecoder("latin1").decode(part)));
}

export async function openVideo(file: File): Promise<Clip> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  const close = () => {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  };
  let queue: Promise<unknown> = Promise.resolve();
  const seek = async (time: number) => {
    const ready = next(video, "seeked");
    video.currentTime = time;
    await ready;
    if (video.readyState < 2) await next(video, "loadeddata");
  };
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const ready = next(video, "loadedmetadata");
    video.src = url;
    await ready;
    if (!video.videoWidth) throw new Error(BROKEN);
    let { duration } = video;
    if (!Number.isFinite(duration)) {
      // Files from a browser recorder have no length until the end has been read.
      await seek(1e7);
      duration = Number.isFinite(video.duration) ? video.duration : video.currentTime;
    }
    if (!(duration > 0)) throw new Error("This video has no length, so there are no frames to read.");
    await seek(0);
    return {
      name: file.name,
      width: video.videoWidth,
      height: video.videoHeight,
      duration,
      read(time, draw, signal) {
        const turn = queue.then(async () => {
          if (signal?.aborted) throw new CancelledError();
          // The extra millisecond avoids landing just before a frame through rounding.
          await seek(Math.max(0, Math.min(time + 0.001, duration - 0.001)));
          if (signal?.aborted) throw new CancelledError();
          return draw(video);
        });
        queue = turn.catch(() => {});
        return turn;
      },
      close,
    };
  } catch (error) {
    close();
    if (await isHevc(file).catch(() => false)) throw new Error(HEVC);
    throw error;
  }
}
