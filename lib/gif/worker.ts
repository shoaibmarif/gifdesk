/// <reference lib="webworker" />
import { compressGif, type CompressOptions } from "./compress.ts";
import { ENCODE_DEFAULTS, GifEncoder, type EncodeOptions } from "./encode.ts";

export type GifRequest =
  | { type: "start"; options: Partial<EncodeOptions> & { width: number; height: number } }
  | { type: "frame"; rgba: Uint8ClampedArray; delay: number }
  | { type: "finish" }
  | { type: "compress"; bytes: Uint8Array; options: CompressOptions };

let encoder: GifEncoder | null = null;

self.onmessage = async (event: MessageEvent<GifRequest>) => {
  const message = event.data;
  try {
    if (message.type === "start") {
      encoder = new GifEncoder({ ...ENCODE_DEFAULTS, ...message.options });
      self.postMessage({ type: "ack" });
    } else if (message.type === "frame") {
      encoder!.addFrame(message.rgba, message.delay);
      self.postMessage({ type: "ack" });
    } else if (message.type === "finish") {
      const bytes = encoder!.finish();
      self.postMessage({ type: "result", data: bytes }, { transfer: [bytes.buffer] });
    } else {
      const result = await compressGif(message.bytes, message.options, (progress, label) =>
        self.postMessage({ type: "progress", progress, label }),
      );
      self.postMessage({ type: "result", data: result });
    }
  } catch (error) {
    self.postMessage({ type: "error", error: error instanceof Error ? error.message : String(error) });
  }
};
