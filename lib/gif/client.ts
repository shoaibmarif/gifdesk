import type { CompressOptions, compressGif } from "./compress.ts";
import type { EncodeOptions } from "./encode.ts";
import type { GifRequest } from "./worker.ts";

type CompressResult = Awaited<ReturnType<typeof compressGif>>;
type Reply =
  | { type: "ack" }
  | { type: "progress"; progress: number; label: string }
  | { type: "result"; data: unknown }
  | { type: "error"; error: string };

export class CancelledError extends Error {
  constructor() {
    super("Cancelled");
    this.name = "CancelledError";
  }
}

/** One request, one answer. Cancelling stops the worker, so nothing keeps running. */
function open(signal?: AbortSignal, onProgress?: (fraction: number, label: string) => void) {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  let settle: { resolve: (value: unknown) => void; reject: (error: Error) => void } | null = null;
  const fail = (error: Error) => {
    worker.terminate();
    settle?.reject(error);
    settle = null;
  };
  worker.onmessage = (event: MessageEvent<Reply>) => {
    const reply = event.data;
    if (reply.type === "progress") onProgress?.(reply.progress, reply.label);
    else if (reply.type === "error") fail(new Error(reply.error));
    else {
      settle?.resolve(reply.type === "result" ? reply.data : undefined);
      settle = null;
    }
  };
  worker.onerror = () => fail(new Error("The GIF worker stopped. The file may be too large for this device's memory."));
  signal?.addEventListener("abort", () => fail(new CancelledError()), { once: true });
  return {
    ask<T>(message: GifRequest, transfer: Transferable[] = []): Promise<T> {
      if (signal?.aborted) return Promise.reject(new CancelledError());
      return new Promise<T>((resolve, reject) => {
        settle = { resolve: resolve as (value: unknown) => void, reject };
        worker.postMessage(message, transfer);
      });
    },
    close: () => worker.terminate(),
  };
}

/**
 * Encodes frames as they are produced. Await each addFrame before the next one:
 * that is what keeps memory flat on long clips.
 * The pixel buffer passed to addFrame is handed over to the worker and unusable afterwards.
 */
export async function openGifEncoder(
  options: Partial<EncodeOptions> & { width: number; height: number },
  signal?: AbortSignal,
) {
  const worker = open(signal);
  await worker.ask({ type: "start", options });
  return {
    addFrame: (rgba: Uint8ClampedArray, delayCs: number) =>
      worker.ask<undefined>({ type: "frame", rgba, delay: delayCs }, [rgba.buffer]),
    async finish(): Promise<Blob> {
      const bytes = await worker.ask<Uint8Array<ArrayBuffer>>({ type: "finish" });
      worker.close();
      return new Blob([bytes], { type: "image/gif" });
    },
    cancel: worker.close,
  };
}

export async function compressInWorker(
  bytes: Uint8Array,
  options: CompressOptions,
  onProgress?: (fraction: number, label: string) => void,
  signal?: AbortSignal,
): Promise<CompressResult> {
  const worker = open(signal, onProgress);
  try {
    return await worker.ask<CompressResult>({ type: "compress", bytes, options });
  } finally {
    worker.close();
  }
}
