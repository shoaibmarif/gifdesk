"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { downloadBlob, formatBytes, trackEvent } from "#shared/core";
import { ProgressBar, Select, Slider } from "#shared/ui";
import { canvasToBlob, context2d, isRtl, makeCanvas } from "../../lib/export/canvas.ts";
import { CancelledError, openGifEncoder } from "../../lib/gif/client.ts";
import { fitCrop, startCrop, type Crop, type CropRatio } from "../../lib/gif/crop.ts";
import type { Dither } from "../../lib/gif/quantize.ts";
import { joinWebp } from "../../lib/gif/webp.ts";
import { NumberField } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { pointIn } from "../desk/Stage.tsx";
import "./gif-make.css";

export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Loop and colours ---------- */

export interface LookSettings {
  loop: "forever" | "once" | "count";
  loopCount: number;
  colors: number;
  dither: Dither;
}
export const LOOK_DEFAULTS: LookSettings = { loop: "forever", loopCount: 3, colors: 256, dither: "floyd" };

export const playsOf = ({ loop, loopCount }: LookSettings) => (loop === "forever" ? 0 : loop === "once" ? 1 : loopCount);

export function LoopFields({ value, onChange }: { value: LookSettings; onChange: (change: Partial<LookSettings>) => void }) {
  return (
    <>
      <Select
        label="Loop"
        value={value.loop}
        options={[
          { value: "forever", label: "Forever" },
          { value: "once", label: "Play once" },
          { value: "count", label: "A set number of times" },
        ]}
        onChange={(loop) => onChange({ loop: loop as LookSettings["loop"] })}
      />
      {value.loop === "count" && (
        <NumberField label="Times to play" value={value.loopCount} min={2} max={10} onChange={(loopCount) => onChange({ loopCount })} />
      )}
    </>
  );
}

export function ColourFields({ value, onChange }: { value: LookSettings; onChange: (change: Partial<LookSettings>) => void }) {
  return (
    <>
      <Select
        label="Colours"
        value={String(value.colors)}
        options={[32, 64, 128, 256].map((n) => ({ value: String(n), label: `${n} colours` }))}
        onChange={(colors) => onChange({ colors: Number(colors) })}
        hint="Fewer colours make a smaller file."
      />
      <Select
        label="Dither"
        value={value.dither}
        options={[
          { value: "none", label: "Off (flat areas, smallest)" },
          { value: "ordered", label: "Ordered (regular pattern)" },
          { value: "floyd", label: "Floyd-Steinberg (smoothest)" },
        ]}
        onChange={(dither) => onChange({ dither: dither as Dither })}
        hint="Dither mixes dots of nearby colours to hide bands."
      />
    </>
  );
}

/* ---------- Crop ---------- */

export function CropFields({
  crop,
  width,
  height,
  adjusting,
  onAdjust,
  onChange,
}: {
  crop: Crop;
  width: number;
  height: number;
  adjusting: boolean;
  onAdjust: (on: boolean) => void;
  onChange: (crop: Crop) => void;
}) {
  const set = (change: Partial<Crop>) => onChange(fitCrop({ ...crop, ...change }, width, height));
  const percent = (value: number) => Math.round(value * 100);
  return (
    <>
      <Select
        label="Crop shape"
        value={crop.ratio}
        options={[
          { value: "none", label: "No crop" },
          { value: "free", label: "Free" },
          { value: "1:1", label: "1:1 square" },
          { value: "4:5", label: "4:5 portrait" },
          { value: "16:9", label: "16:9 wide" },
        ]}
        onChange={(ratio) => {
          onChange(startCrop(ratio as CropRatio, width, height));
          onAdjust(ratio !== "none");
        }}
      />
      {crop.ratio !== "none" && (
        <>
          <button type="button" className="gd-mini" aria-pressed={adjusting} onClick={() => onAdjust(!adjusting)}>
            {adjusting ? "Done, show the result" : "Move the crop box"}
          </button>
          <Slider label={crop.ratio === "free" ? "Crop width" : "Crop size"} value={percent(crop.width)} min={5} max={100} unit="%" onChange={(v) => set({ width: v / 100 })} />
          {crop.ratio === "free" && <Slider label="Crop height" value={percent(crop.height)} min={5} max={100} unit="%" onChange={(v) => set({ height: v / 100 })} />}
          <Slider label="From the left" value={percent(crop.x)} min={0} max={95} unit="%" onChange={(v) => set({ x: v / 100 })} />
          <Slider label="From the top" value={percent(crop.y)} min={0} max={95} unit="%" onChange={(v) => set({ y: v / 100 })} />
        </>
      )}
    </>
  );
}

/** Pointer version of the crop sliders. Goes inside a Stage that shows the whole picture. */
export function CropOverlay({ crop, width, height, onChange }: { crop: Crop; width: number; height: number; onChange: (crop: Crop) => void }) {
  const area = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; resize: boolean; crop: Crop } | null>(null);
  return (
    <div ref={area} className="gm-crop-area" aria-hidden="true">
      <div
        className="gm-crop"
        style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}
        onPointerDown={(event) => {
          if (!area.current) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          grab.current = { ...pointIn(event, area.current, 1, 1), resize: (event.target as Element).tagName === "I", crop };
        }}
        onPointerMove={(event) => {
          const from = grab.current;
          if (!from || !area.current) return;
          const at = pointIn(event, area.current, 1, 1);
          const dx = at.x - from.x;
          const dy = at.y - from.y;
          const old = from.crop;
          // While resizing, the top left corner stays where it is.
          const next = from.resize
            ? { ...old, width: Math.min(old.width + dx, 1 - old.x), height: Math.min(old.height + dy, 1 - old.y) }
            : { ...old, x: old.x + dx, y: old.y + dy };
          onChange(fitCrop(next, width, height));
        }}
        onPointerUp={() => {
          grab.current = null;
        }}
        onPointerCancel={() => {
          grab.current = null;
        }}
      >
        <i />
      </div>
    </div>
  );
}

/* ---------- Text ---------- */

/** One centred line with an outline. Shrinks when it would not fit. */
export function outlinedText(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, room: number) {
  c.save();
  const font = (px: number) => `800 ${px}px system-ui, "Segoe UI", Tahoma, sans-serif`;
  c.font = font(size);
  const px = size * Math.min(1, room / (c.measureText(text).width + size * 0.2 || 1));
  c.font = font(px);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.direction = isRtl(text) ? "rtl" : "ltr";
  c.lineJoin = "round";
  c.lineWidth = px * 0.2;
  const light = Number.parseInt(color.slice(1, 3), 16) * 0.3 + Number.parseInt(color.slice(3, 5), 16) * 0.59 + Number.parseInt(color.slice(5, 7), 16) * 0.11;
  c.strokeStyle = light > 110 ? "#1c1418" : "#ffffff";
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}

/* ---------- Making the file ---------- */

export type Format = "gif" | "webp";

/** Everything needed to draw a finished animation, one frame at a time. */
export interface Movie {
  width: number;
  height: number;
  /** One entry per frame, in centiseconds. */
  delays: number[];
  /** Draws frame `index` on a cleared canvas of width x height. */
  paint: (index: number, context: CanvasRenderingContext2D, signal: AbortSignal) => void | Promise<void>;
  format: Format;
  plays: number;
  colors: number;
  dither: Dither;
  differencing: boolean;
  transparent: boolean;
  sharedPalette: boolean;
}

export const canSaveWebp = () => makeCanvas(1, 1).toDataURL("image/webp").startsWith("data:image/webp");

const spread = (count: number, wanted: number) =>
  Array.from({ length: Math.min(count, wanted) }, (_, i) => Math.floor((i * count) / Math.min(count, wanted)));

/** Small copies of up to 16 frames, joined, to pick one palette that suits them all. */
async function paletteSample(movie: Movie, context: CanvasRenderingContext2D, signal: AbortSignal) {
  const { width, height } = movie;
  const scale = Math.min(1, 128 / Math.max(width, height));
  const small = makeCanvas(width * scale, height * scale);
  const c = context2d(small, { willReadFrequently: true });
  c.imageSmoothingEnabled = false;
  const picks = spread(movie.delays.length, 16);
  const size = small.width * small.height * 4;
  const sample = new Uint8ClampedArray(size * picks.length);
  for (const [i, pick] of picks.entries()) {
    context.clearRect(0, 0, width, height);
    await movie.paint(pick, context, signal);
    c.clearRect(0, 0, small.width, small.height);
    c.drawImage(context.canvas, 0, 0, small.width, small.height);
    sample.set(c.getImageData(0, 0, small.width, small.height).data, i * size);
  }
  return sample;
}

async function encodeFrames(movie: Movie, picks: readonly number[], signal: AbortSignal, onFrame?: (done: number) => void): Promise<Blob> {
  const { width, height, delays, plays, colors, dither, differencing, transparent } = movie;
  const canvas = makeCanvas(width, height);
  const context = context2d(canvas, { willReadFrequently: true });
  const paint = async (index: number) => {
    if (signal.aborted) throw new CancelledError();
    context.clearRect(0, 0, width, height);
    await movie.paint(index, context, signal);
  };
  if (movie.format === "webp") {
    const stills: { file: Uint8Array; delayMs: number }[] = [];
    for (const [done, index] of picks.entries()) {
      await paint(index);
      const still = await canvasToBlob(canvas, "webp", 80);
      stills.push({ file: new Uint8Array(await still.arrayBuffer()), delayMs: (delays[index] ?? 10) * 10 });
      onFrame?.(done + 1);
    }
    return new Blob([joinWebp(stills, { width, height, plays })], { type: "image/webp" });
  }
  const sample = movie.sharedPalette ? await paletteSample(movie, context, signal) : undefined;
  const encoder = await openGifEncoder({ width, height, colors, dither, plays, differencing, transparent, sample }, signal);
  try {
    for (const [done, index] of picks.entries()) {
      await paint(index);
      await encoder.addFrame(context.getImageData(0, 0, width, height).data, delays[index] ?? 10);
      onFrame?.(done + 1);
    }
    return await encoder.finish();
  } catch (error) {
    encoder.cancel();
    throw error;
  }
}

const run = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

/** Encodes nine frames for real and works out the rest from them. Short animations are encoded in full. */
async function estimate(movie: Movie, signal: AbortSignal) {
  const count = movie.delays.length;
  const size = async (picks: number[]) => (await encodeFrames(movie, picks, signal)).size;
  if (count <= 9) return size(run(0, count));
  if (movie.format === "webp") return ((await size(spread(count, 5))) / 5) * count;
  const first = await size([0]);
  let later = 0;
  for (const from of [Math.floor(count * 0.2), Math.floor(count * 0.7)]) later += ((await size(run(from, 3))) - (await size([from]))) / 4;
  return first + later * (count - 1);
}

/** Estimated bytes for this movie, or null while it is being worked out. Memoise `movie`. */
export function useEstimate(movie: Movie | null, paused: boolean) {
  const [known, setKnown] = useState<{ movie: Movie; bytes: number } | null>(null);
  useEffect(() => {
    if (!movie || paused) return;
    const job = new AbortController();
    const timer = setTimeout(() => {
      estimate(movie, job.signal).then(
        (bytes) => !job.signal.aborted && setKnown({ movie, bytes }),
        // A failed estimate only leaves the size empty. Making the file reports the real problem.
        () => {},
      );
    }, 500);
    return () => {
      clearTimeout(timer);
      job.abort();
    };
  }, [movie, paused]);
  return known && known.movie === movie ? known.bytes : null;
}

export interface Made {
  movie: Movie;
  blob: Blob;
  url: string;
  name: string;
}

export function useMaker(tool: string) {
  const [progress, setProgress] = useState<{ value: number; label: string } | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => (made ? () => URL.revokeObjectURL(made.url) : undefined), [made]);
  const make = async (movie: Movie, name: string) => {
    job.current?.abort();
    const mine = new AbortController();
    job.current = mine;
    setError("");
    setProgress({ value: 0, label: "Reading the first frame" });
    const began = performance.now();
    const count = movie.delays.length;
    try {
      const blob = await encodeFrames(movie, run(0, count), mine.signal, (done) => {
        const spent = (performance.now() - began) / 1000;
        const left = Math.ceil((spent / done) * (count - done));
        setProgress({
          value: (done / count) * 100,
          label: `Frame ${done} of ${count}${spent > 2 && done < count ? `, about ${left} ${left === 1 ? "second" : "seconds"} left` : ""}`,
        });
      });
      if (!mine.signal.aborted) setMade({ movie, blob, url: URL.createObjectURL(blob), name });
    } catch (problem) {
      if (!mine.signal.aborted) {
        setError(messageOf(problem));
        trackEvent("tool_error", { tool, error_code: "encode_failed" });
      }
    } finally {
      if (job.current === mine) setProgress(null);
    }
  };
  return { progress, made, error, make, cancel: () => job.current?.abort() };
}

const BIG = 15 * 1024 * 1024;

/** The make button with size estimate, progress, and the finished file. */
export function MakeBar({
  tool,
  movie,
  name,
  maker,
  bytes,
  onStart,
}: {
  tool: string;
  movie: Movie | null;
  name: string;
  maker: ReturnType<typeof useMaker>;
  bytes: number | null;
  onStart: () => void;
}) {
  const { progress, made, error } = maker;
  const [open] = useState(() => !prefersStill());
  const kind = movie?.format === "webp" ? "WebP" : "GIF";
  const madeKind = made?.movie.format === "webp" ? "WebP" : "GIF";
  const smaller = movie ? [320, 240, 160].find((width) => width < movie.width) : undefined;
  return (
    <div className="gd-export">
      {movie ? (
        <p className="tk-muted" role="status">
          {movie.width} x {movie.height} px, {movie.delays.length} {movie.delays.length === 1 ? "frame" : "frames"},{" "}
          {(movie.delays.reduce((sum, delay) => sum + delay, 0) / 100).toFixed(1)} s.{" "}
          {bytes === null ? "Working out the size." : `About ${formatBytes(bytes)}.`}
        </p>
      ) : (
        <p className="tk-muted">Add at least one frame to make a GIF.</p>
      )}
      {movie && bytes !== null && bytes > BIG && (
        <p className="gd-warning">
          This {kind} would be about {formatBytes(bytes)}. Try {smaller ? `${smaller} px wide or ` : ""}
          {kind === "WebP" ? "a shorter clip" : movie.colors > 64 ? "64 colours" : "fewer frames"}.
        </p>
      )}
      {progress ? (
        <ProgressBar value={progress.value} label={progress.label} onCancel={maker.cancel} />
      ) : (
        <div className="tk-actions">
          <button
            type="button"
            className="tk-btn"
            disabled={!movie}
            onClick={() => {
              if (!movie) return;
              onStart();
              void maker.make(movie, name);
            }}
          >
            Make {kind}
          </button>
        </div>
      )}
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
      {made && !progress && (
        <div className="gm-made">
          <p role="status">
            <strong>
              {madeKind} ready: {formatBytes(made.blob.size)}, {made.movie.width} x {made.movie.height} px.
            </strong>{" "}
            {made.movie !== movie && `You changed something since. Press Make ${kind} again to include it.`}
          </p>
          <div className="tk-actions">
            <button
              type="button"
              className="tk-btn"
              onClick={() => {
                downloadBlob(made.blob, made.name);
                trackEvent("tool_download", { tool, type: "single" });
              }}
            >
              Download {madeKind}
            </button>
            {madeKind === "GIF" && (
              <Link className="tk-btn tk-btn-ghost" href="/gif-compressor/">
                Compress this GIF
              </Link>
            )}
          </div>
          {madeKind === "GIF" && <p className="tk-muted">To compress it, download it first and drop it on the GIF Compressor page.</p>}
          <details open={open}>
            <summary>Finished {madeKind}</summary>
            {/* eslint-disable-next-line @next/next/no-img-element -- local file made on this device */}
            <img src={made.url} alt={`Finished ${madeKind}`} width={made.movie.width} height={made.movie.height} style={{ height: "auto", width: "auto" }} />
          </details>
        </div>
      )}
    </div>
  );
}
