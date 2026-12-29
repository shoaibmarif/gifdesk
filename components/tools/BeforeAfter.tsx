"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { downloadBlob, formatBytes, trackEvent } from "#shared/core";
import { CodeBlock, ProgressBar, Select, Slider, Toggle } from "#shared/ui";
import { context2d, fitRect, fromCanvas, IMAGE_ACCEPT, isRtl, loadImages, makeCanvas, roundedRect, safeScale, type LoadedImage, type Rect } from "../../lib/export/canvas.ts";
import { commonFrame, EASINGS, embedSnippet, imageAddress, sweepFrames, type Easing, type FitMode } from "../../lib/export/compare.ts";
import { CancelledError, openGifEncoder } from "../../lib/gif/client.ts";
import { autoBitrate, encodeVideo, evenSize } from "../../lib/video/encode.ts";
import { ColorField, Desk, FileButton, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { pointIn, Stage } from "../desk/Stage.tsx";

const TOOL = "before-after-slider";
const GIF_FRAME_MS = 80;
const VIDEO_FRAME_MS = 40;

const DEFAULTS = {
  labelBefore: "Before",
  labelAfter: "After",
  showLabels: true,
  labelsAtTop: true,
  vertical: true,
  color: "#ffffff",
  lineWidth: 4,
  round: true,
  fit: "crop" as FitMode,
};
type Style = typeof DEFAULTS;
interface Doc {
  before: LoadedImage | null;
  after: LoadedImage | null;
  sample: boolean;
  style: Style;
}

function drawn(width: number, height: number, name: string, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = makeCanvas(width, height);
  paint(context2d(canvas));
  return fromCanvas(canvas, name);
}

function samplePair(): [LoadedImage, LoadedImage] {
  const room = (wall: string, floor: string, sofa: string, done: boolean) =>
    drawn(1200, 800, done ? "Room after" : "Room before", (c) => {
      const box = (x: number, y: number, width: number, height: number, color: string, radius = 0) => {
        c.fillStyle = color;
        roundedRect(c, { x, y, width, height }, radius);
        c.fill();
      };
      box(0, 0, 1200, 800, wall);
      box(0, 590, 1200, 210, floor);
      box(130, 110, 250, 280, "#ffffff", 6);
      box(145, 125, 220, 250, done ? "#9bd8f0" : "#8d9aa0");
      box(250, 125, 10, 250, "#ffffff");
      if (done) {
        box(520, 130, 150, 190, "#f2a65a", 4);
        box(700, 170, 110, 150, "#2f6f62", 4);
        box(330, 690, 620, 60, "#f6dfae", 30);
        box(1010, 250, 10, 380, "#7a5a3c");
        box(960, 200, 110, 90, "#ffe08a", 14);
        for (const [x, y] of [[90, 470], [60, 520], [120, 520]] as const) box(x, y, 60, 110, "#3a8f5c", 30);
        box(70, 600, 90, 90, "#d9683b", 10);
      } else {
        c.strokeStyle = "#8f8577";
        c.lineWidth = 4;
        c.beginPath();
        for (const [x, y] of [[620, 0], [650, 70], [610, 130], [660, 210]] as const) c.lineTo(x, y);
        c.stroke();
      }
      box(400, 430, 500, 150, sofa, 34);
      box(370, 500, 80, 160, sofa, 26);
      box(850, 500, 80, 160, sofa, 26);
      box(400, 540, 500, 120, sofa, 18);
      if (done) {
        box(450, 450, 90, 90, "#ffd84d", 16);
        box(760, 450, 90, 90, "#f7f2ea", 16);
      }
    });
  return [room("#b9b0a2", "#7d6a58", "#857b74", false), room("#f4e9dc", "#c98f5e", "#2f7f86", true)];
}

function initialDoc(): Doc {
  const [before, after] = samplePair();
  return { before, after, sample: true, style: DEFAULTS };
}

const unitOf = (width: number, height: number) => Math.max(width, height) / 1200;

function drawLabel(c: CanvasRenderingContext2D, text: string, area: Rect, unit: number, atTop: boolean, atRight: boolean) {
  if (!text.trim()) return;
  const size = 34 * unit;
  const margin = 24 * unit;
  c.save();
  c.font = `600 ${size}px system-ui, sans-serif`;
  c.direction = isRtl(text) ? "rtl" : "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const width = Math.min(c.measureText(text).width + size * 1.2, area.width - margin * 2);
  const box = {
    x: atRight ? area.x + area.width - margin - width : area.x + margin,
    y: atTop ? area.y + margin : area.y + area.height - margin - size * 1.7,
    width,
    height: size * 1.7,
  };
  c.fillStyle = "rgba(0,0,0,.65)";
  roundedRect(c, box, size * 0.35);
  c.fill();
  c.fillStyle = "#ffffff";
  c.fillText(text, box.x + width / 2, box.y + box.height / 2 + size * 0.04, Math.max(1, width - size * 0.6));
  c.restore();
}

function drawImageIn(c: CanvasRenderingContext2D, image: LoadedImage | null, area: Rect, fit: FitMode) {
  c.fillStyle = image ? "#ffffff" : "#d9d3d6";
  c.fillRect(area.x, area.y, area.width, area.height);
  if (!image) return;
  const place = fitRect(image.width, image.height, area, fit === "fit" ? "contain" : "cover");
  c.drawImage(image.source, place.x, place.y, place.width, place.height);
}

/** `shown` is how much of the first picture is visible, 0 to 1. */
function drawSplit(c: CanvasRenderingContext2D, { before, after, style }: Doc, width: number, height: number, shown: number, line = true) {
  const unit = unitOf(width, height);
  const full = { x: 0, y: 0, width, height };
  const at = shown * (style.vertical ? width : height);
  for (const second of [false, true]) {
    c.save();
    c.beginPath();
    if (style.vertical) c.rect(second ? at : 0, 0, second ? width - at : at, height);
    else c.rect(0, second ? at : 0, width, second ? height - at : at);
    c.clip();
    drawImageIn(c, second ? after : before, full, style.fit);
    if (style.showLabels) {
      const atTop = style.vertical ? style.labelsAtTop : !second;
      drawLabel(c, second ? style.labelAfter : style.labelBefore, full, unit, atTop, style.vertical && second);
    }
    c.restore();
  }
  if (!line || shown <= 0 || shown >= 1) return;
  const thick = style.lineWidth * unit;
  c.fillStyle = style.color;
  c.save();
  c.shadowColor = "rgba(0,0,0,.45)";
  c.shadowBlur = 8 * unit;
  c.translate(style.vertical ? at : width / 2, style.vertical ? height / 2 : at);
  if (!style.vertical) c.rotate(Math.PI / 2);
  const reach = style.vertical ? height : width;
  c.fillRect(-thick / 2, -reach / 2, thick, reach);
  const knob = style.round ? { x: -30, y: -30, width: 60, height: 60 } : { x: -10, y: -42, width: 20, height: 84 };
  roundedRect(c, { x: knob.x * unit, y: knob.y * unit, width: knob.width * unit, height: knob.height * unit }, 30 * unit);
  c.fill();
  c.restore();
}

function stillSize(frame: { width: number; height: number }, side: boolean, lineWidth: number) {
  const gap = Math.max(1, Math.round(lineWidth * unitOf(frame.width, frame.height)));
  return side
    ? { gap, width: frame.width * 2 + gap, height: frame.height }
    : { gap, width: frame.width, height: frame.height * 2 + gap };
}

function drawStill(c: CanvasRenderingContext2D, { before, after, style }: Doc, frame: { width: number; height: number }, side: boolean) {
  const { gap, width, height } = stillSize(frame, side, style.lineWidth);
  c.fillStyle = style.color;
  c.fillRect(0, 0, width, height);
  for (const second of [false, true]) {
    const area = { x: second && side ? frame.width + gap : 0, y: second && !side ? frame.height + gap : 0, ...frame };
    drawImageIn(c, second ? after : before, area, style.fit);
    if (style.showLabels) drawLabel(c, second ? style.labelAfter : style.labelBefore, area, unitOf(frame.width, frame.height), style.labelsAtTop, false);
  }
}

type Output = "still" | "gif" | "webm" | "embed";
interface Motion {
  mode: "sweep" | "flash";
  seconds: number;
  easing: Easing;
  size: number;
}

function motionSize(frame: { width: number; height: number }, longSide: number) {
  const scale = Math.min(1, longSide / Math.max(frame.width, frame.height));
  return { width: Math.max(2, Math.round(frame.width * scale)), height: Math.max(2, Math.round(frame.height * scale)) };
}

/** Pixels from both pictures plus the divider, for one palette that suits every frame. */
function paletteSample(doc: Doc, size: { width: number; height: number }) {
  const small = motionSize(size, 200);
  const canvas = makeCanvas(small.width, small.height * 3);
  const c = context2d(canvas, { willReadFrequently: true });
  for (const [row, shown] of [1, 0, 0.5].entries()) {
    c.setTransform(1, 0, 0, 1, 0, row * small.height);
    drawSplit(c, doc, small.width, small.height, shown);
  }
  return c.getImageData(0, 0, canvas.width, canvas.height).data;
}

async function makeGif(doc: Doc, size: { width: number; height: number }, frames: { reveal: number; ms: number }[], onFrame: (done: number) => void, signal: AbortSignal) {
  const canvas = makeCanvas(size.width, size.height);
  const c = context2d(canvas, { willReadFrequently: true });
  const encoder = await openGifEncoder({ ...size, sample: paletteSample(doc, size), colors: 256, dither: "floyd", plays: 0 }, signal);
  try {
    for (const [index, { reveal, ms }] of frames.entries()) {
      drawSplit(c, doc, size.width, size.height, 1 - reveal);
      await encoder.addFrame(c.getImageData(0, 0, size.width, size.height).data, ms / 10);
      onFrame(index + 1);
    }
    return await encoder.finish();
  } catch (error) {
    encoder.cancel();
    throw error;
  }
}

function MotionExport({ doc, frame, motion, format, disabled }: { doc: Doc; frame: { width: number; height: number }; motion: Motion; format: "gif" | "webm"; disabled: boolean }) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const { mode, seconds, easing, size } = motion;
  const target = motionSize(frame, size);
  // Encodes two small copies for real and follows the growth between them up to the full size.
  useEffect(() => {
    if (format !== "gif" || disabled) return;
    const control = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const full = motionSize(frame, size);
        const tests = [];
        for (const side of [Math.min(size, 280), 140]) {
          const small = motionSize(frame, side);
          const blob = await makeGif(doc, small, sweepFrames(mode, seconds, easing, GIF_FRAME_MS), () => {}, control.signal);
          tests.push({ area: small.width * small.height, bytes: blob.size });
        }
        const [large, tiny] = tests;
        const growth = large.area > tiny.area ? Math.log(large.bytes / tiny.bytes) / Math.log(large.area / tiny.area) : 1;
        if (!control.signal.aborted) setEstimate(large.bytes * ((full.width * full.height) / large.area) ** growth);
      } catch {
        if (!control.signal.aborted) setEstimate(null);
      }
    }, 800);
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [doc, frame, mode, seconds, easing, size, format, disabled]);

  const run = async () => {
    const control = new AbortController();
    job.current = control;
    setError("");
    setMessage("");
    try {
      let blob: Blob;
      let extension: string = format;
      let note = "";
      if (format === "gif") {
        const frames = sweepFrames(mode, seconds, easing, GIF_FRAME_MS);
        setProgress({ done: 0, total: frames.length });
        blob = await makeGif(doc, target, frames, (done) => setProgress({ done, total: frames.length }), control.signal);
      } else {
        const width = evenSize(target.width);
        const height = evenSize(target.height);
        // Recorders only store changes, so still moments are sent as repeated frames.
        const frames = sweepFrames(mode, seconds, easing, VIDEO_FRAME_MS).flatMap(({ reveal, ms }) =>
          Array.from({ length: Math.round(ms / VIDEO_FRAME_MS) }, () => reveal),
        );
        setProgress({ done: 0, total: frames.length });
        const canvas = makeCanvas(width, height);
        const c = context2d(canvas);
        const pictures = (function* () {
          for (const reveal of frames) {
            drawSplit(c, doc, width, height, 1 - reveal);
            yield { canvas, durationMs: VIDEO_FRAME_MS };
          }
        })();
        const video = await encodeVideo(pictures, {
          width,
          height,
          bitrate: autoBitrate(width, height),
          format: "webm",
          onFrame: (done) => done % 5 === 0 && setProgress({ done, total: frames.length }),
          signal: control.signal,
        });
        blob = video.blob;
        extension = video.extension;
        note = video.note ?? "";
      }
      if (control.signal.aborted) return;
      downloadBlob(blob, `before-after.${extension}`);
      trackEvent("tool_download", { tool: TOOL, type: "single" });
      setMessage(`Saved before-after.${extension} (${formatBytes(blob.size)}). ${note}`);
    } catch (cause) {
      if (cause instanceof CancelledError) setMessage("Stopped. Nothing was saved.");
      else {
        setError(messageOf(cause));
        trackEvent("tool_error", { tool: TOOL, error_code: format });
      }
    } finally {
      setProgress(null);
    }
  };
  return (
    <>
      <p className="tk-muted">
        {target.width} x {target.height} px, loops.{" "}
        {format === "gif"
          ? estimate !== null && !disabled && `About ${formatBytes(estimate)}. Photos with fine detail make bigger files.`
          : "Recording runs in real time. Keep this tab open until it ends."}
      </p>
      {format === "gif" && estimate !== null && estimate > 8e6 && <p className="gd-warning">That is a large GIF. Pick a smaller size, or save a WebM video.</p>}
      {progress ? (
        <ProgressBar value={progress.done} max={progress.total} label={format === "gif" ? "Making the GIF" : "Recording the video"} onCancel={() => job.current?.abort()} />
      ) : (
        <div className="tk-actions">
          <button type="button" className="tk-btn" disabled={disabled} onClick={run}>
            Download {format === "gif" ? "GIF" : "WebM"}
          </button>
        </div>
      )}
      <p className="tk-muted" role="status">
        {message}
      </p>
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export default function BeforeAfter() {
  const history = useUndoable<Doc>(initialDoc);
  const doc = history.value;
  const { before, after, style } = doc;
  const [start, setStart] = useState(50);
  const [position, setPosition] = useState(50);
  const [output, setOutput] = useState<Output>("still");
  const [side, setSide] = useState(true);
  const [motion, setMotion] = useState<Motion>({ mode: "sweep", seconds: 3, easing: "smooth", size: 640 });
  const [playing, setPlaying] = useState(false);
  const [addresses, setAddresses] = useState({ before: "", after: "" });
  const [status, setStatus] = useState("This is a sample. Drop your own before and after images, or paste them.");
  const [error, setError] = useState("");
  const load = useRef(0);

  const first = before ?? after;
  const second = after ?? before;
  const [aw, ah, bw, bh] = [first?.width ?? 1200, first?.height ?? 800, second?.width ?? 1200, second?.height ?? 800];
  const [frame, setFrame] = useState(() => commonFrame({ width: aw, height: ah }, { width: bw, height: bh }, style.fit));
  const wanted = commonFrame({ width: aw, height: ah }, { width: bw, height: bh }, style.fit);
  if (wanted.width !== frame.width || wanted.height !== frame.height) setFrame(wanted);
  const missing = !before || !after;
  const differs = Math.abs(aw / ah / (bw / bh) - 1) > 0.01;

  const change = (next: Partial<Style>) => history.set((old) => ({ ...old, style: { ...old.style, ...next } }), Object.keys(next).join());
  const setMove = (next: Partial<Motion>) => setMotion((old) => ({ ...old, ...next }));

  const open = async (files: File[], slot: "before" | "after" | "split" | "auto") => {
    const ticket = ++load.current;
    setError("");
    setStatus("Opening...");
    const { images, errors } = await loadImages(files.slice(0, slot === "auto" ? 2 : 1));
    if (ticket !== load.current) return;
    setError(errors.join(" "));
    const [one, two] = images;
    if (!one) return setStatus("Nothing changed.");
    if (slot === "split") return split(one);
    if (two) {
      history.set((old) => ({ ...old, before: one, after: two, sample: false }));
      setStatus(files.length > 2 ? "Only the first two images were used." : "Both images are in. Drag the divider to compare.");
      return;
    }
    // A lone picture starts a new pair, or takes the empty side, or replaces the second picture.
    const target = slot === "auto" ? (doc.sample || !before ? "before" : "after") : slot;
    history.set((old) => ({ ...old, ...(old.sample ? { before: null, after: null } : {}), [target]: one, sample: false }));
    setStatus(`The ${target} image is in.`);
  };
  const split = (image: LoadedImage) => {
    const { vertical } = style;
    const width = vertical ? Math.floor(image.width / 2) : image.width;
    const height = vertical ? image.height : Math.floor(image.height / 2);
    if (!width || !height) return setError("That picture is too small to split.");
    const half = (x: number, y: number, name: string) => drawn(width, height, name, (c) => c.drawImage(image.source, -x, -y));
    history.set((old) => ({
      ...old,
      before: half(0, 0, `${image.name} (first half)`),
      after: half(vertical ? width : 0, vertical ? 0 : height, `${image.name} (second half)`),
      sample: false,
    }));
    setStatus(`Split into ${vertical ? "left and right" : "top and bottom"} halves.`);
  };
  const reset = () => {
    load.current++;
    const [one, two] = samplePair();
    history.set({ before: one, after: two, sample: true, style: DEFAULTS });
    setStart(50);
    setPosition(50);
    setSide(true);
    setOutput("still");
    setMotion({ mode: "sweep", seconds: 3, easing: "smooth", size: 640 });
    setPlaying(false);
    setAddresses({ before: "", after: "" });
    setError("");
    setStatus("Back to the sample and the standard settings.");
  };

  useEffect(() => {
    if (!playing) return;
    const frames = sweepFrames(motion.mode, motion.seconds, motion.easing, GIF_FRAME_MS);
    const total = frames.reduce((sum, { ms }) => sum + ms, 0);
    const began = performance.now();
    let request = 0;
    const tick = (now: number) => {
      let time = Math.max(0, now - began) % total;
      const current = frames.find(({ ms }) => (time -= ms) < 0);
      if (current) setPosition((1 - current.reveal) * 100);
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, motion.mode, motion.seconds, motion.easing]);

  const move = (value: number) => {
    setPlaying(false);
    setPosition(Math.min(100, Math.max(0, value)));
  };
  const drag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = pointIn(event, event.currentTarget, 100, 100);
    move(style.vertical ? point.x : point.y);
  };
  const draw = useCallback((c: CanvasRenderingContext2D) => drawSplit(c, doc, frame.width, frame.height, position / 100), [doc, frame, position]);
  const drawPreview = useCallback((c: CanvasRenderingContext2D) => drawStill(c, doc, frame, side), [doc, frame, side]);
  const still = stillSize(frame, side, style.lineWidth);
  const renderStill = () => {
    const scale = safeScale(still.width, still.height);
    const canvas = makeCanvas(still.width * scale, still.height * scale);
    const c = context2d(canvas);
    c.scale(canvas.width / still.width, canvas.height / still.height);
    drawStill(c, doc, frame, side);
    return canvas;
  };

  const goodAddresses = [addresses.before, addresses.after].map(imageAddress);
  const snippet = embedSnippet({
    before: goodAddresses[0] ?? "https://example.com/before.jpg",
    after: goodAddresses[1] ?? "https://example.com/after.jpg",
    labels: style.showLabels ? [style.labelBefore, style.labelAfter] : ["", ""],
    labelsAtTop: style.labelsAtTop,
    vertical: style.vertical,
    color: style.color,
    lineWidth: style.lineWidth,
    round: style.round,
    start,
    width: frame.width,
    height: frame.height,
    mode: style.fit,
  });
  const only = missing ? first : null;

  return (
    <Desk
      label="Before and after slider"
      accept={IMAGE_ACCEPT}
      multiple
      onFiles={(files) => open(files, "auto")}
      status={status}
      error={error}
      toolbar={
        <>
          <FileButton label="Before image" accept={IMAGE_ACCEPT} onFiles={(files) => open(files, "before")} primary />
          <FileButton label="After image" accept={IMAGE_ACCEPT} onFiles={(files) => open(files, "after")} primary />
          <FileButton label="Split one image" accept={IMAGE_ACCEPT} onFiles={(files) => open(files, "split")} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => history.set((old) => ({ ...old, before: old.after, after: old.before }))}>
            Swap
          </button>
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      tray={
        <>
          {missing && (
            <p className="gd-warning">
              Add the {before ? "after" : "before"} image to finish the pair.{" "}
              {only && (
                <button type="button" className="gd-mini" onClick={() => split(only)}>
                  Or split this image in half
                </button>
              )}
            </p>
          )}
          {!missing && differs && (
            <p className="gd-warning">
              Your images have different shapes.{" "}
              {style.fit === "fit" ? (
                <button type="button" className="gd-mini" onClick={() => change({ fit: "crop" })}>
                  Crop both to match
                </button>
              ) : (
                "Both are cropped to the part they share. Choose Fit under Images to show all of each one."
              )}
            </p>
          )}
        </>
      }
      panel={
        <>
          <PanelSection title="Images and divider" open>
            <Segmented label="Divider direction" value={style.vertical ? 1 : 0} options={[{ value: 1, label: "Left and right" }, { value: 0, label: "Top and bottom" }]} onChange={(value) => change({ vertical: value === 1 })} />
            <Segmented label="Different shapes" value={style.fit} options={[{ value: "crop", label: "Crop to match" }, { value: "fit", label: "Fit, keep all" }]} onChange={(fit) => change({ fit })} />
            <Segmented label="Handle" value={style.round ? 1 : 0} options={[{ value: 1, label: "Circle" }, { value: 0, label: "Bar" }]} onChange={(value) => change({ round: value === 1 })} />
            <Slider label="Divider width" value={style.lineWidth} min={2} max={8} unit="px" onChange={(lineWidth) => change({ lineWidth })} />
            <ColorField label="Divider colour" value={style.color} onChange={(color) => change({ color })} />
          </PanelSection>
          <PanelSection title="Labels" open>
            <Toggle label="Show labels" checked={style.showLabels} onChange={(showLabels) => change({ showLabels })} />
            <div className="gd-row">
              <TextField label="First label" value={style.labelBefore} maxLength={40} onChange={(labelBefore) => change({ labelBefore })} />
              <TextField label="Second label" value={style.labelAfter} maxLength={40} onChange={(labelAfter) => change({ labelAfter })} />
            </div>
            <Segmented label="Label position" value={style.labelsAtTop ? 1 : 0} options={[{ value: 1, label: "Top" }, { value: 0, label: "Bottom" }]} onChange={(value) => change({ labelsAtTop: value === 1 })} />
          </PanelSection>
          <div className="gd-export">
            <Segmented
              label="Output"
              value={output}
              options={[
                { value: "still", label: "Still image" },
                { value: "gif", label: "GIF" },
                { value: "webm", label: "WebM video" },
                { value: "embed", label: "Website code" },
              ]}
              onChange={(value) => {
                setOutput(value);
                setPlaying(false);
              }}
            />
            {(output === "gif" || output === "webm") && (
              <>
                <Segmented label="Movement" value={motion.mode} options={[{ value: "sweep", label: "Sweep" }, { value: "flash", label: "Flash" }]} onChange={(mode) => setMove({ mode })} />
                <Slider label="Length" value={motion.seconds} min={1} max={6} step={0.5} unit="s" onChange={(seconds) => setMove({ seconds })} hint={motion.mode === "sweep" ? "Each end also holds for half a second." : "Each image shows for half of this time."} />
                {motion.mode === "sweep" && (
                  <Select
                    label="Speed curve"
                    value={motion.easing}
                    options={[{ value: "smooth", label: "Smooth start and end" }, { value: "linear", label: "Even speed" }, { value: "late", label: "Slow start, fast end" }]}
                    onChange={(value) => value in EASINGS && setMove({ easing: value as Easing })}
                  />
                )}
                <Segmented label="Longest side" value={motion.size} options={[320, 480, 640, 800, 1080].map((value) => ({ value, label: `${value} px` }))} onChange={(size) => setMove({ size })} />
                <button type="button" className="tk-btn tk-btn-ghost" onClick={() => { if (playing) setPosition(start); setPlaying(!playing); }}>
                  {playing ? "Stop preview" : "Play preview"}
                </button>
                <MotionExport key={output} doc={doc} frame={frame} motion={motion} format={output} disabled={missing} />
              </>
            )}
            {output === "embed" && (
              <>
                <p className="tk-muted">Upload both photos to your own site first, then paste their addresses here. This tool does not host them.</p>
                {(["before", "after"] as const).map((name, index) => (
                  <div key={name}>
                    <TextField label={`Address of the ${name} photo`} value={addresses[name]} placeholder={`https://example.com/${name}.jpg`} maxLength={2000} onChange={(value) => setAddresses((old) => ({ ...old, [name]: value }))} />
                    {addresses[name].trim() && !goodAddresses[index] && <p className="tk-error">Use an address that starts with https://, or a path on your own site.</p>}
                  </div>
                ))}
                <Slider label="Start position" value={start} min={0} max={100} unit="%" onChange={(value) => { setStart(value); move(value); }} />
                {goodAddresses.includes(null) && <p className="gd-warning">The code still has example addresses in it.</p>}
                <CodeBlock code={snippet} language="HTML" wrap />
              </>
            )}
          </div>
          {output === "still" && (
            <ExportBar tool={TOOL} name="before-after" render={renderStill} signature={drawPreview} formats={["png", "jpg"]} disabled={missing}>
              <Segmented label="Layout" value={side ? 1 : 0} options={[{ value: 1, label: "Side by side" }, { value: 0, label: "Stacked" }]} onChange={(value) => setSide(value === 1)} />
              <Stage width={still.width} height={still.height} draw={drawPreview} label="Preview of the still image" maxHeight="260px" />
              <p className="tk-muted">
                {still.width} x {still.height} px
              </p>
            </ExportBar>
          )}
          {missing && <p className="gd-warning">Downloads are off until both images are in.</p>}
        </>
      }
    >
      <Stage
        width={frame.width}
        height={frame.height}
        draw={draw}
        label={`${style.labelBefore || "Before"} and ${style.labelAfter || "After"} images with a divider`}
        style={{ touchAction: style.vertical ? "pan-y" : "pan-x", cursor: style.vertical ? "ew-resize" : "ns-resize" }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={(event) => event.buttons > 0 && drag(event)}
      >
        <div
          role="slider"
          tabIndex={0}
          aria-label="Divider position"
          aria-orientation={style.vertical ? "horizontal" : "vertical"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position)}
          aria-valuetext={`${Math.round(position)}% ${style.labelBefore || "before"}, ${100 - Math.round(position)}% ${style.labelAfter || "after"}`}
          style={{
            position: "absolute",
            width: 48,
            height: 48,
            borderRadius: "50%",
            pointerEvents: "none",
            left: style.vertical ? `${position}%` : "50%",
            top: style.vertical ? "50%" : `${position}%`,
            transform: "translate(-50%, -50%)",
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 10 : 1;
            const next = { ArrowLeft: position - step, ArrowUp: position - step, ArrowRight: position + step, ArrowDown: position + step, PageUp: position + 10, PageDown: position - 10, Home: 0, End: 100 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            move(next);
          }}
        />
      </Stage>
    </Desk>
  );
}
