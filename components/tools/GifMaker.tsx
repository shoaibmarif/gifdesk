"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadBlob, replaceExtension, trackEvent } from "#shared/core";
import { Select, Slider, Toggle } from "#shared/ui";
import { canvasToBlob, context2d, fitRect, IMAGE_ACCEPT, loadImages, makeCanvas } from "../../lib/export/canvas.ts";
import { fitCrop, NO_CROP, type Crop } from "../../lib/gif/crop.ts";
import { compositeFrames, decodeGif, isGif, shownDelay } from "../../lib/gif/decode.ts";
import { clampDelay, inRange, planFades, type FadeStep } from "../../lib/gif/timeline.ts";
import { ColorField, Desk, FileButton, NumberField, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { FilmStrip, thumbUrl } from "../desk/FilmStrip.tsx";
import { moveItem, useUndoable } from "../desk/hooks.ts";
import { pointIn, Stage } from "../desk/Stage.tsx";
import { productFrames } from "./gifMakerSamples.ts";
import {
  ColourFields,
  CropFields,
  CropOverlay,
  LOOK_DEFAULTS,
  LoopFields,
  MakeBar,
  outlinedText,
  playsOf,
  prefersStill,
  useEstimate,
  useMaker,
  type LookSettings,
  type Movie,
} from "./gifShared.tsx";

const TOOL = "gif-maker-and-editor";
const DEFAULTS = { delay: 50, loop: LOOK_DEFAULTS.loop, loopCount: LOOK_DEFAULTS.loopCount, colors: 256, dither: LOOK_DEFAULTS.dither, sharedPalette: false };
const MANY_FRAMES = 300;
const MOST_FRAMES = 1000;
const MAX_SIDE = 2000;

interface Frame {
  id: string;
  name: string;
  /** Never drawn on again, so copies and undo steps can share it. */
  image: HTMLCanvasElement;
  /** Centiseconds. */
  delay: number;
}

interface Label {
  id: string;
  text: string;
  /** Centre, as a share of the finished picture. */
  x: number;
  y: number;
  /** Share of the picture height. */
  size: number;
  color: string;
  all: boolean;
  from: number;
  to: number;
}

interface Doc extends LookSettings {
  /** The drawn example is replaced by the first real file. */
  sample: boolean;
  frames: Frame[];
  /** Delay for frames that are added. */
  delay: number;
  sizeFrom: "first" | "largest" | "custom";
  scale: number;
  width: number;
  height: number;
  fit: "contain" | "cover" | "stretch";
  transparent: boolean;
  background: string;
  crop: Crop;
  labels: Label[];
  fade: number;
  sharedPalette: boolean;
}

const newFrame = (image: HTMLCanvasElement, name: string, delay: number): Frame => ({ id: crypto.randomUUID(), image, name, delay });
const sampleFrames = (images: HTMLCanvasElement[], delay: number) => images.map((image, i) => newFrame(image, `Sample ${i + 1}`, delay));
const newLabel = (change: Partial<Label> = {}): Label => ({
  id: crypto.randomUUID(),
  text: "Your text",
  x: 0.5,
  y: 0.85,
  size: 0.12,
  color: "#ffffff",
  all: true,
  from: 1,
  to: 1,
  ...change,
});

function startDoc(): Doc {
  return {
    ...DEFAULTS,
    sample: true,
    frames: sampleFrames(productFrames(), DEFAULTS.delay),
    sizeFrom: "first",
    scale: 100,
    width: 480,
    height: 480,
    fit: "contain",
    transparent: false,
    background: "#ffffff",
    crop: NO_CROP,
    labels: [],
    fade: 0,
  };
}

/** The full canvas, and the part of it that is kept after cropping. */
function layoutOf({ frames, sizeFrom, scale, width, height, crop }: Doc) {
  let full = { width, height };
  if (sizeFrom !== "custom") {
    const used = sizeFrom === "first" ? frames.slice(0, 1) : frames;
    const w = used.reduce((most, { image }) => Math.max(most, image.width), 1);
    const h = used.reduce((most, { image }) => Math.max(most, image.height), 1);
    const by = Math.min(scale / 100, MAX_SIDE / Math.max(w, h));
    full = { width: Math.max(1, Math.round(w * by)), height: Math.max(1, Math.round(h * by)) };
  }
  const kept = fitCrop(crop, full.width, full.height);
  return { full, crop: kept, width: Math.max(1, Math.round(full.width * kept.width)), height: Math.max(1, Math.round(full.height * kept.height)) };
}
type Layout = ReturnType<typeof layoutOf>;

/** Draws one frame. `whole` shows the canvas before cropping, without text. */
function paintFrame(c: CanvasRenderingContext2D, doc: Doc, layout: Layout, index: number, whole = false) {
  const frame = doc.frames[index];
  const { full, crop, width, height } = layout;
  c.save();
  if (!whole) c.translate(-crop.x * full.width, -crop.y * full.height);
  if (!doc.transparent) {
    c.fillStyle = doc.background;
    c.fillRect(0, 0, full.width, full.height);
  }
  if (frame) {
    const box = { x: 0, y: 0, ...full };
    const at = doc.fit === "stretch" ? box : fitRect(frame.image.width, frame.image.height, box, doc.fit);
    c.imageSmoothingQuality = "high";
    c.beginPath();
    c.rect(0, 0, full.width, full.height);
    c.clip();
    c.drawImage(frame.image, at.x, at.y, at.width, at.height);
  }
  c.restore();
  if (whole) return;
  for (const label of doc.labels) {
    if (label.text.trim() && (label.all || inRange(index, label.from, label.to))) {
      outlinedText(c, label.text.trim(), label.x * width, label.y * height, label.size * height, label.color, width * 0.96);
    }
  }
}

function paintStep(c: CanvasRenderingContext2D, doc: Doc, layout: Layout, step: FadeStep) {
  if (!step.mix) return paintFrame(c, doc, layout, step.frame);
  c.save();
  // Adding the two weighted pictures keeps solid areas solid, which drawing one over the other would not.
  c.globalCompositeOperation = "lighter";
  for (const [index, share] of [[step.frame, 1 - step.mix], [step.next, step.mix]] as const) {
    const layer = makeCanvas(layout.width, layout.height);
    paintFrame(context2d(layer), doc, layout, index);
    c.globalAlpha = share;
    c.drawImage(layer, 0, 0, layout.width, layout.height);
  }
  c.restore();
}

function quarterTurn(image: HTMLCanvasElement) {
  const turned = makeCanvas(image.height, image.width);
  const c = context2d(turned);
  c.translate(turned.width, 0);
  c.rotate(Math.PI / 2);
  c.drawImage(image, 0, 0);
  return turned;
}

interface Import {
  frames: Frame[];
  plays?: number;
  transparent?: boolean;
  note?: string;
}

const pause = () => new Promise((resolve) => setTimeout(resolve));

async function importGif(name: string, bytes: Uint8Array): Promise<Import> {
  const gif = decodeGif(bytes);
  const { width, height } = gif;
  const most = Math.max(1, Math.min(MOST_FRAMES, Math.floor(3e8 / (width * height))));
  const total = gif.frames.length;
  gif.frames.length = Math.min(total, most);
  const frames: Frame[] = [];
  let transparent = false;
  for (const pixels of compositeFrames(gif)) {
    const image = makeCanvas(width, height);
    const data = new ImageData(new Uint8ClampedArray(pixels), width, height);
    context2d(image).putImageData(data, 0, 0);
    if (!frames.length) for (let i = 3; i < pixels.length && !transparent; i += 4) transparent = pixels[i] === 0;
    frames.push(newFrame(image, `${name} ${frames.length + 1}`, clampDelay(shownDelay(gif.frames[frames.length]?.delay ?? 10))));
    if (frames.length % 20 === 0) await pause();
  }
  const note = total > most ? `${name} has ${total} frames. Only the first ${most} were opened, to save memory.` : gif.truncated ? `${name} is cut off. The complete frames were opened.` : undefined;
  return { frames, plays: gif.plays, transparent, note };
}

async function importFile(file: File, delay: number): Promise<Import> {
  const head = new Uint8Array(await file.slice(0, 6).arrayBuffer());
  if (isGif(head)) return importGif(file.name, new Uint8Array(await file.arrayBuffer()));
  const { images, errors } = await loadImages([file]);
  const [image] = images;
  if (!image) throw new Error(errors[0] ?? `${file.name} could not be opened.`);
  // shortcut: photos are kept at 1600 px on the long side to save memory; raise it if GIFs above 1600 px are wanted.
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  if (scale === 1) return { frames: [newFrame(image.source, file.name, delay)] };
  const small = makeCanvas(image.width * scale, image.height * scale);
  context2d(small).drawImage(image.source, 0, 0, small.width, small.height);
  return { frames: [newFrame(small, file.name, delay)] };
}

/** Real files replace the drawn example, and join frames that are already there. */
function addImports(old: Doc, imports: Import[]): Doc {
  const added = imports.flatMap((item) => item.frames);
  if (!added.length) return old;
  if (!old.sample && old.frames.length) return { ...old, frames: [...old.frames, ...added] };
  const long = Math.max(added[0]?.image.width ?? 1, added[0]?.image.height ?? 1);
  const plays = imports[0]?.plays;
  return {
    ...old,
    ...(plays === undefined ? {} : { loop: plays === 0 ? "forever" : plays === 1 ? "once" : "count", loopCount: Math.min(10, Math.max(2, plays)) }),
    sample: false,
    frames: added,
    delay: added[0]?.delay ?? old.delay,
    // Phone photos would make a huge GIF at full size. GIFs keep their own size.
    scale: plays === undefined ? Math.min(100, Math.max(5, Math.floor((800 / long) * 100))) : 100,
    transparent: old.transparent || imports.some((item) => item.transparent),
    crop: NO_CROP,
    labels: old.sample ? [] : old.labels,
  };
}

export default function GifMaker() {
  const history = useUndoable(startDoc);
  const doc = history.value;
  const set = (change: Partial<Doc>, tag = "") => history.set((old) => ({ ...old, ...change }), tag);

  const [picked, setPicked] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersStill());
  const [at, setAt] = useState(0);
  const [adjusting, setAdjusting] = useState(false);
  const [onion, setOnion] = useState(false);
  const [loading, setLoading] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const resets = useRef(0);
  const maker = useMaker(TOOL);
  const busy = maker.progress !== null;

  const { frames } = doc;
  const count = frames.length;
  const selected = Math.min(picked, Math.max(0, count - 1));
  const layout = useMemo(() => layoutOf(doc), [doc]);
  const plan = useMemo(() => planFades(doc.frames.map((frame) => frame.delay), doc.fade, doc.loop !== "once"), [doc]);
  const running = playing && !busy && !adjusting && plan.length > 1;
  const still = Math.max(0, plan.findIndex((step) => step.frame === selected && !step.mix));
  const shown = running ? at % plan.length : still;

  const movie = useMemo<Movie | null>(
    () =>
      doc.frames.length
        ? {
            width: layout.width,
            height: layout.height,
            delays: plan.map((step) => step.delay),
            paint: (index, context) => {
              const step = plan[index];
              if (step) paintStep(context, doc, layout, step);
            },
            format: "gif",
            plays: playsOf(doc),
            colors: doc.colors,
            dither: doc.dither,
            differencing: true,
            transparent: doc.transparent,
            sharedPalette: doc.sharedPalette,
          }
        : null,
    [doc, layout, plan],
  );
  const bytes = useEstimate(movie, busy);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setAt(shown + 1), (plan[shown]?.delay ?? 10) * 10);
    return () => clearTimeout(timer);
  }, [running, shown, plan]);

  const draw = useCallback(
    (c: CanvasRenderingContext2D) => {
      const step = plan[shown];
      if (!step) return;
      if (adjusting) return paintFrame(c, doc, layout, step.frame, true);
      paintStep(c, doc, layout, step);
      if (onion && !running && step.frame > 0) {
        const before = makeCanvas(layout.width, layout.height);
        paintFrame(context2d(before), doc, layout, step.frame - 1);
        c.globalAlpha = 0.3;
        c.drawImage(before, 0, 0);
        c.globalAlpha = 1;
      }
    },
    [doc, layout, plan, shown, adjusting, onion, running],
  );

  const select = (index: number) => {
    setPlaying(false);
    setPicked(index);
  };
  const toggle = () => {
    if (playing) setPicked(plan[shown]?.frame ?? 0);
    else {
      setAt(still);
      setAdjusting(false);
    }
    setPlaying(!playing);
  };

  const load = async (files: File[]) => {
    const round = resets.current;
    const imports: Import[] = [];
    const problems: string[] = [];
    setErrors([]);
    for (const [i, file] of files.entries()) {
      setLoading(`Opening ${file.name} (${i + 1} of ${files.length})`);
      try {
        const item = await importFile(file, doc.delay);
        imports.push(item);
        if (item.note) problems.push(item.note);
      } catch (problem) {
        problems.push(messageOf(problem));
        trackEvent("tool_error", { tool: TOOL, error_code: "open_failed" });
      }
      if (round !== resets.current) return;
    }
    setLoading("");
    setErrors(problems);
    history.set((old) => addImports(old, imports));
  };

  const editFrames = (change: (frames: Frame[]) => Frame[], tag = "") => history.set((old) => ({ ...old, frames: change(old.frames) }), tag);
  const setLabel = (id: string, change: Partial<Label>, tag = "") =>
    history.set((old) => ({ ...old, labels: old.labels.map((label) => (label.id === id ? { ...label, ...change } : label)) }), `${tag}-${id}`);
  const withDelay = (delay: number) => (list: Frame[]) => list.map((frame) => ({ ...frame, delay }));
  const speedUp = (by: number) => editFrames((list) => list.map((frame) => ({ ...frame, delay: clampDelay(frame.delay / by) })));

  const savePng = async () => {
    try {
      const canvas = makeCanvas(layout.width, layout.height);
      paintFrame(context2d(canvas), doc, layout, selected);
      downloadBlob(await canvasToBlob(canvas, "png"), `frame-${selected + 1}.png`);
      trackEvent("tool_download", { tool: TOOL, type: "single" });
    } catch (problem) {
      setErrors([messageOf(problem)]);
    }
  };

  const current = frames[selected];

  return (
    <Desk
      label="GIF maker desk"
      accept={IMAGE_ACCEPT}
      multiple
      onFiles={load}
      status={loading || (doc.sample ? "This is a drawn example. Drop your own images or a GIF to start." : `${count} ${count === 1 ? "frame" : "frames"} on the strip.`)}
      error={errors.join(" ")}
      toolbar={
        <>
          <FileButton label={doc.sample || !count ? "Open images or GIF" : "Add images or GIF"} accept={IMAGE_ACCEPT} multiple onFiles={load} primary />
          <UndoButtons history={history} />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              resets.current++;
              setLoading("");
              setErrors([]);
              setPicked(0);
              setAdjusting(false);
              setOnion(false);
              history.set(startDoc());
            }}
          >
            Reset
          </button>
        </>
      }
      tray={
        <>
          <FilmStrip
            label="Frames"
            items={frames.map((frame) => ({ id: frame.id, thumb: thumbUrl(frame.image), label: frame.name, note: `${frame.delay / 100} s` }))}
            selected={selected}
            onSelect={select}
            onMove={(from, to) => editFrames((list) => moveItem(list, from, to))}
            onRemove={(index) => editFrames((list) => list.filter((_, i) => i !== index))}
            onDuplicate={(index) => editFrames((list) => list.flatMap((frame, i) => (i === index ? [frame, { ...frame, id: crypto.randomUUID() }] : [frame])))}
          />
          {count > MANY_FRAMES && (
            <p className="gd-warning">
              {count} frames need a lot of memory, and the browser may become slow. Remove some frames or make the GIF smaller.
            </p>
          )}
          <MakeBar tool={TOOL} movie={movie} name={doc.sample ? "animation.gif" : replaceExtension((frames[0]?.name ?? "animation").replace(/ \d+$/, ""), "gif")} maker={maker} bytes={bytes} onStart={() => setAdjusting(false)} />
        </>
      }
      panel={
        <>
          <PanelSection title="Frames and speed" open>
            {current && (
              <div className="gd-row">
                <NumberField
                  label={`Frame ${selected + 1} delay`}
                  value={current.delay / 100}
                  min={0.02}
                  max={10}
                  step={0.01}
                  unit="s"
                  onChange={(value) => editFrames((list) => list.map((frame, i) => (i === selected ? { ...frame, delay: clampDelay(value * 100) } : frame)))}
                />
                <NumberField
                  label="All delays"
                  value={doc.delay / 100}
                  min={0.02}
                  max={10}
                  step={0.01}
                  unit="s"
                  onChange={(value) => {
                    const delay = clampDelay(value * 100);
                    history.set((old) => ({ ...old, delay, frames: withDelay(delay)(old.frames) }));
                  }}
                />
              </div>
            )}
            {current && frames.some((frame) => frame.delay !== doc.delay) && (
              <button type="button" className="gd-mini" onClick={() => editFrames(withDelay(doc.delay))}>
                Set every frame to {doc.delay / 100} s
              </button>
            )}
            <div className="gm-buttons" role="group" aria-label="Change the speed of all frames">
              {[0.5, 0.75, 1.5, 2].map((by) => (
                <button key={by} type="button" className="gd-mini" onClick={() => speedUp(by)}>
                  {by}x speed
                </button>
              ))}
            </div>
            <div className="gm-buttons">
              <button type="button" className="gd-mini" onClick={() => editFrames((list) => [...list].reverse())}>
                Reverse all
              </button>
              <button type="button" className="gd-mini" disabled={!current} onClick={() => editFrames((list) => list.map((frame, i) => (i === selected ? { ...frame, image: quarterTurn(frame.image) } : frame)))}>
                Rotate this frame 90°
              </button>
              <button type="button" className="gd-mini" onClick={() => editFrames((list) => list.map((frame) => ({ ...frame, image: quarterTurn(frame.image) })))}>
                Rotate all 90°
              </button>
            </div>
            <LoopFields value={doc} onChange={(change) => set(change)} />
          </PanelSection>
          <PanelSection title="Canvas" open>
            <Select
              label="Canvas size"
              value={doc.sizeFrom}
              options={[
                { value: "first", label: "Size of the first frame" },
                { value: "largest", label: "Size of the largest frame" },
                { value: "custom", label: "Custom" },
              ]}
              onChange={(sizeFrom) => set({ sizeFrom: sizeFrom as Doc["sizeFrom"] })}
            />
            {doc.sizeFrom === "custom" ? (
              <div className="gd-row">
                <NumberField label="Width" value={doc.width} min={16} max={MAX_SIDE} unit="px" onChange={(width) => set({ width })} />
                <NumberField label="Height" value={doc.height} min={16} max={MAX_SIDE} unit="px" onChange={(height) => set({ height })} />
              </div>
            ) : (
              <Slider label="Resize" value={doc.scale} min={5} max={200} unit="%" onChange={(scale) => set({ scale }, "scale")} hint={`The canvas is ${layout.full.width} x ${layout.full.height} px.`} />
            )}
            <Segmented
              label="Frames of another shape"
              value={doc.fit}
              options={[
                { value: "contain", label: "Fit inside" },
                { value: "cover", label: "Fill" },
                { value: "stretch", label: "Stretch" },
              ]}
              onChange={(fit) => set({ fit })}
            />
            <Toggle label="Transparent background" hint="GIF pixels are fully clear or fully solid, so soft edges become hard." checked={doc.transparent} onChange={(transparent) => set({ transparent })} />
            {!doc.transparent && <ColorField label="Background colour" value={doc.background} onChange={(background) => set({ background }, "background")} />}
          </PanelSection>
          <PanelSection title="Crop">
            <CropFields crop={layout.crop} width={layout.full.width} height={layout.full.height} adjusting={adjusting} onAdjust={setAdjusting} onChange={(crop) => set({ crop }, "crop")} />
          </PanelSection>
          <PanelSection title="Text">
            {doc.labels.map((label, i) => (
              <div key={label.id} className="gm-text" role="group" aria-label={`Text ${i + 1}`}>
                <TextField label={`Text ${i + 1}`} value={label.text} maxLength={120} onChange={(text) => setLabel(label.id, { text }, "text")} />
                <Toggle label="Show on all frames" checked={label.all} onChange={(all) => setLabel(label.id, { all, from: Math.min(label.from, count), to: all ? label.to : count })} />
                {!label.all && (
                  <div className="gd-row">
                    <NumberField label="From frame" value={label.from} min={1} max={Math.max(1, count)} onChange={(from) => setLabel(label.id, { from })} />
                    <NumberField label="To frame" value={label.to} min={1} max={Math.max(1, count)} onChange={(to) => setLabel(label.id, { to })} />
                  </div>
                )}
                <Slider label="Text size" value={Math.round(label.size * 100)} min={4} max={40} unit="%" onChange={(size) => setLabel(label.id, { size: size / 100 }, "size")} />
                <Slider label="Left to right" value={Math.round(label.x * 100)} min={0} max={100} unit="%" onChange={(x) => setLabel(label.id, { x: x / 100 }, "x")} />
                <Slider label="Top to bottom" value={Math.round(label.y * 100)} min={0} max={100} unit="%" onChange={(y) => setLabel(label.id, { y: y / 100 }, "y")} />
                <ColorField label="Text colour" value={label.color} onChange={(color) => setLabel(label.id, { color }, "color")} />
                <button type="button" className="gd-mini" onClick={() => set({ labels: doc.labels.filter((other) => other.id !== label.id) })}>
                  Remove text {i + 1}
                </button>
              </div>
            ))}
            <button type="button" className="gd-mini" onClick={() => set({ labels: [...doc.labels, newLabel({ y: doc.labels.length % 2 ? 0.15 : 0.85, to: Math.max(1, count) })] })}>
              Add text
            </button>
          </PanelSection>
          <PanelSection title="Colours">
            <ColourFields value={doc} onChange={(change) => set(change)} />
            <Segmented
              label="Palette"
              value={doc.sharedPalette ? "shared" : "own"}
              options={[
                { value: "own", label: "One per frame" },
                { value: "shared", label: "One for all" },
              ]}
              onChange={(value) => set({ sharedPalette: value === "shared" })}
            />
            <p className="tk-field-hint">One per frame suits different photos. One for all stops colours from flickering between similar frames.</p>
          </PanelSection>
          <PanelSection title="Advanced">
            <Slider
              label="Fade between frames"
              value={doc.fade}
              min={0}
              max={8}
              onChange={(value) => set({ fade: value === 1 ? (doc.fade === 0 ? 2 : 0) : value }, "fade")}
              hint="0 is off. 2 to 8 adds that many in-between frames of 0.05 s after each frame, so the file grows."
            />
            <Toggle label="Onion skin" hint="While paused, shows the frame before this one at 30%. It is not saved in the GIF." checked={onion} onChange={setOnion} />
          </PanelSection>
        </>
      }
    >
      {count ? (
        <div className="gm-view">
          <Stage
            width={adjusting ? layout.full.width : layout.width}
            height={adjusting ? layout.full.height : layout.height}
            draw={draw}
            maxHeight="52vh"
            className={doc.transparent ? "gd-checker" : undefined}
            label={adjusting ? "Whole canvas with the crop box" : running ? "GIF preview, playing" : `Frame ${selected + 1} of ${count}`}
          >
            {adjusting ? (
              <CropOverlay crop={layout.crop} width={layout.full.width} height={layout.full.height} onChange={(crop) => set({ crop }, "crop")} />
            ) : (
              doc.labels
                .filter((label) => label.all || inRange(plan[shown]?.frame ?? 0, label.from, label.to))
                .map((label) => (
                  <div
                    key={label.id}
                    className="gm-text-handle"
                    aria-hidden="true"
                    style={{ left: `${label.x * 100}%`, top: `${label.y * 100}%`, height: `${label.size * 100}%` }}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => {
                      const stage = event.currentTarget.parentElement;
                      if (!stage || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                      const to = pointIn(event, stage, 1, 1);
                      setLabel(label.id, { x: Math.min(1, Math.max(0, to.x)), y: Math.min(1, Math.max(0, to.y)) }, "move");
                    }}
                  />
                ))
            )}
          </Stage>
          <div className="gm-controls">
            <button type="button" className="gd-mini" disabled={busy || count < 2} onClick={toggle}>
              {running ? "Pause" : "Play"}
            </button>
            <button type="button" className="gd-mini" disabled={running || selected === 0} onClick={() => select(selected - 1)}>
              Previous frame
            </button>
            <button type="button" className="gd-mini" disabled={running || selected >= count - 1} onClick={() => select(selected + 1)}>
              Next frame
            </button>
            <button type="button" className="gd-mini" disabled={running} onClick={savePng}>
              Save frame as PNG
            </button>
            <span>
              Frame {(plan[shown]?.frame ?? 0) + 1} of {count}
            </span>
          </div>
        </div>
      ) : (
        <p className="tk-muted">No frames yet. Drop images or a GIF here, or press Undo to bring the last one back.</p>
      )}
    </Desk>
  );
}
