import { CancelledError } from "../gif/client.ts";
import { muxMp4, type VideoSample } from "./mp4.ts";

export interface VideoFrameInput {
  canvas: HTMLCanvasElement;
  durationMs: number;
}
export interface VideoOptions {
  /** Even numbers only; use evenSize. */
  width: number;
  height: number;
  bitrate: number;
  format: "mp4" | "webm";
  onFrame?: (done: number) => void;
  signal?: AbortSignal;
}
export interface VideoResult {
  blob: Blob;
  extension: "mp4" | "webm";
  /** Set when the browser could not make the requested format. */
  note?: string;
}

export const evenSize = (value: number) => Math.max(2, Math.ceil(value / 2) * 2);

/** About 0.12 bits per pixel per frame at 30 fps, kept inside the 0.5 to 8 Mbps range. */
export const autoBitrate = (width: number, height: number) =>
  Math.min(8e6, Math.max(5e5, Math.round(width * height * 30 * 0.12)));

/** Baseline profile first: it never reorders frames and every phone can play it. */
async function findAvcConfig(options: VideoOptions): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of ["avc1.42E01F", "avc1.42E028", "avc1.42E033", "avc1.42001F", "avc1.640028"]) {
    const config: VideoEncoderConfig = {
      codec,
      width: options.width,
      height: options.height,
      bitrate: options.bitrate,
      avc: { format: "avc" },
    };
    const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (support?.supported) return config;
  }
  return null;
}

async function encodeMp4(config: VideoEncoderConfig, frames: AsyncIterable<VideoFrameInput> | Iterable<VideoFrameInput>, options: VideoOptions) {
  const samples: VideoSample[] = [];
  let avcC: Uint8Array | null = null;
  let failure: Error | null = null;
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === "key", time: chunk.timestamp });
      const description = meta?.decoderConfig?.description;
      if (description && !avcC) {
        avcC = ArrayBuffer.isView(description)
          ? new Uint8Array(description.buffer.slice(description.byteOffset, description.byteOffset + description.byteLength) as ArrayBuffer)
          : new Uint8Array(description.slice(0) as ArrayBuffer);
      }
    },
    error(error) {
      failure = error;
    },
  });
  encoder.configure(config);
  let time = 0;
  let count = 0;
  let nextKey = 0;
  try {
    for await (const { canvas, durationMs } of frames) {
      if (options.signal?.aborted) throw new CancelledError();
      if (failure) throw failure;
      const frame = new VideoFrame(canvas, { timestamp: time, duration: durationMs * 1000 });
      encoder.encode(frame, { keyFrame: time >= nextKey });
      frame.close();
      if (time >= nextKey) nextKey = time + 2e6;
      time += durationMs * 1000;
      options.onFrame?.(++count);
      while (encoder.encodeQueueSize > 4) await new Promise((resolve) => setTimeout(resolve, 4));
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (failure) throw failure;
  if (!avcC) throw new Error("This browser's video encoder did not return a playable file.");
  return new Blob([muxMp4(samples, { width: options.width, height: options.height, avcC, endTime: time })], {
    type: "video/mp4",
  });
}

/** Plays the frames in real time into MediaRecorder, so a 10 second clip takes 10 seconds. */
async function recordWebm(frames: AsyncIterable<VideoFrameInput> | Iterable<VideoFrameInput>, options: VideoOptions) {
  const type = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
    (value) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(value),
  );
  if (!type) return null;
  const canvas = document.createElement("canvas");
  canvas.width = options.width;
  canvas.height = options.height;
  const context = canvas.getContext("2d")!;
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: options.bitrate });
  const parts: Blob[] = [];
  recorder.ondataavailable = (event) => parts.push(event.data);
  const stopped = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start();
  try {
    let count = 0;
    // Waiting until a fixed clock time stops late timers from adding up and slowing the video.
    let due = performance.now();
    for await (const { canvas: source, durationMs } of frames) {
      if (options.signal?.aborted) throw new CancelledError();
      context.drawImage(source, 0, 0, options.width, options.height);
      options.onFrame?.(++count);
      await new Promise((resolve) => setTimeout(resolve, (due += durationMs) - performance.now()));
    }
  } finally {
    recorder.stop();
    await stopped;
  }
  return new Blob(parts, { type: "video/webm" });
}

/** The frames may reuse one canvas: each one is read before the next is requested. */
export async function encodeVideo(
  frames: AsyncIterable<VideoFrameInput> | Iterable<VideoFrameInput>,
  options: VideoOptions,
): Promise<VideoResult> {
  const config = options.format === "mp4" ? await findAvcConfig(options) : null;
  if (config) return { blob: await encodeMp4(config, frames, options), extension: "mp4" };
  const webm = await recordWebm(frames, options);
  if (webm) {
    return {
      blob: webm,
      extension: "webm",
      note: options.format === "mp4" ? "This browser cannot make MP4 files at this size, so you got a WebM video instead." : undefined,
    };
  }
  const fallback = options.format === "webm" ? await findAvcConfig(options) : null;
  if (fallback) {
    return {
      blob: await encodeMp4(fallback, frames, options),
      extension: "mp4",
      note: "This browser cannot record WebM, so you got an MP4 video instead.",
    };
  }
  throw new Error("This browser cannot create video files. Try the current version of Chrome, Edge, Firefox or Safari.");
}
