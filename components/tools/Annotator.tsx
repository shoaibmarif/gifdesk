"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { downloadBlob, trackEvent, zipBlobs } from "#shared/core";
import { Slider, Toggle } from "#shared/ui";
import { canvasToBlob, IMAGE_ACCEPT, loadImages, safeScale, type LoadedImage, type Rect } from "../../lib/export/canvas.ts";
import { handlesOf, hitShape, isCover, paintBase, paintMark, renderAnnotated, shapeBox, unitOf, wholeRect, type Kind, type Look, type Shape } from "../../lib/export/annotate-draw.ts";
import { boundsOf, corners, resizeBox, scalePoints, snapAngle, snapSquare, type Point } from "../../lib/layout/annotate.ts";
import { ColorField, Desk, FileButton, NumberField, PanelSection, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { moveItem, useUndoable } from "../desk/hooks.ts";
import { sampleScreenshot } from "../desk/samples.ts";
import { pointIn, Stage } from "../desk/Stage.tsx";

const TOOL = "image-annotator";
const NEW_TEXT = "Your text";

type ToolName = Kind | "select" | "crop";
const TOOLS: { name: ToolName; label: string; key: string }[] = [
  { name: "select", label: "Select", key: "V" },
  { name: "arrow", label: "Arrow", key: "A" },
  { name: "line", label: "Line", key: "L" },
  { name: "rect", label: "Rectangle", key: "R" },
  { name: "ellipse", label: "Ellipse", key: "E" },
  { name: "pen", label: "Pen", key: "P" },
  { name: "marker", label: "Highlighter", key: "H" },
  { name: "text", label: "Text", key: "T" },
  { name: "step", label: "Number", key: "N" },
  { name: "blur", label: "Blur", key: "B" },
  { name: "pixelate", label: "Pixelate", key: "X" },
  { name: "solid", label: "Solid box", key: "S" },
  { name: "crop", label: "Crop", key: "C" },
];
const labelOf = (name: ToolName) => TOOLS.find((tool) => tool.name === name)?.label ?? name;

const COLORS = [
  { name: "Red", value: "#e5484d" },
  { name: "Orange", value: "#f76b15" },
  { name: "Yellow", value: "#ffe600" },
  { name: "Green", value: "#2e9e5b" },
  { name: "Blue", value: "#2f7be5" },
  { name: "Purple", value: "#8e4ec6" },
  { name: "Black", value: "#111418" },
  { name: "White", value: "#ffffff" },
];

const DEFAULTS = {
  tool: "arrow" as ToolName,
  color: "#e5484d",
  markerColor: "#ffe600",
  coverColor: "#111418",
  width: 6,
  fill: false,
  size: 32,
  bold: true,
  pill: true,
  shadow: true,
  block: 16,
  keys: true,
};
type Settings = typeof DEFAULTS;

interface Doc {
  image: LoadedImage;
  shapes: Shape[];
  crop: Rect | null;
  sample: boolean;
}

type Gesture = { pointer: number; from: Point } & (
  | { type: "draw"; shape: Shape }
  | { type: "move"; shape: Shape }
  | { type: "resize"; shape: Shape; handle: number }
  | { type: "crop"; box: Rect; handle: number }
  | { type: "crop-move"; box: Rect }
);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const colorKey = (kind: ToolName) => (kind === "marker" ? "markerColor" : kind === "solid" ? "coverColor" : "color");

function makeShape(kind: Kind, points: Point[], look: Settings, extra: Partial<Shape> = {}): Shape {
  const { width, fill, size, bold, pill, shadow, block } = look;
  return { id: crypto.randomUUID(), kind, points, color: look[colorKey(kind)], width, fill, size, bold, pill, shadow, block, text: "", n: 1, ...extra };
}

const fullRect = ({ width, height }: LoadedImage): Rect => ({ x: 0, y: 0, width, height });
const inside = ({ x, y, width, height }: Rect, p: Point) => p.x >= x && p.x <= x + width && p.y >= y && p.y <= y + height;
const fit = (p: Point, { x, y, width, height }: Rect): Point => ({ x: clamp(p.x, x, x + width), y: clamp(p.y, y, y + height) });

/** Moves a mark but keeps its middle on the picture, so it can always be found again. */
function shift(shape: Shape, dx: number, dy: number, image: LoadedImage): Shape {
  const box = shapeBox(shape, image);
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const to = fit({ x: middle.x + dx, y: middle.y + dy }, fullRect(image));
  return { ...shape, points: shape.points.map(({ x, y }) => ({ x: x + to.x - middle.x, y: y + to.y - middle.y })) };
}

function resize(shape: Shape, handle: number, to: Point, straight: boolean, image: LoadedImage): Shape {
  if (shape.kind === "arrow" || shape.kind === "line") {
    const other = shape.points[1 - handle];
    const end = straight ? snapAngle(other, to) : to;
    return { ...shape, points: handle ? [other, end] : [end, other] };
  }
  const box = shapeBox(shape, image);
  if (shape.kind === "text" || shape.kind === "step") {
    const anchor = shape.points[0];
    const reach = Math.hypot(box.x + box.width - anchor.x, box.y + box.height - anchor.y);
    return { ...shape, size: Math.round(clamp((shape.size * Math.hypot(to.x - anchor.x, to.y - anchor.y)) / reach, 14, 96)) };
  }
  return { ...shape, points: scalePoints(shape.points, box, resizeBox(box, handle, to, straight)) };
}

function sampleDoc(look: Settings): Doc {
  const mark = (kind: Kind, points: number[][], extra?: Partial<Shape>) => makeShape(kind, points.map(([x, y]) => ({ x, y })), look, extra);
  return {
    image: { ...sampleScreenshot(), name: "Screenshot" },
    sample: true,
    crop: null,
    shapes: [
      mark("rect", [[586, 78], [914, 190]], { color: "#e5484d", width: 5 }),
      mark("step", [[586, 78]], { n: 1, color: "#e5484d", size: 30 }),
      mark("arrow", [[1010, 300], [890, 200]], { color: "#e5484d" }),
      mark("text", [[900, 306]], { text: "This number is wrong", size: 26, color: "#e5484d", pill: true }),
      mark("pixelate", [[258, 474], [470, 510]], { block: 16 }),
    ],
  };
}

/** The marks with the one being drawn, moved or resized put in place. */
const withDraft = (shapes: Shape[], draft: Shape | null) =>
  !draft ? shapes : shapes.some(({ id }) => id === draft.id) ? shapes.map((shape) => (shape.id === draft.id ? draft : shape)) : [...shapes, draft];

function paintPreview(context: CanvasRenderingContext2D, { image, shapes, crop }: Doc, draft: Shape | null, selectedId: string, cropping: boolean, cropDraft: Rect | null) {
  const pixel = Math.min(2, devicePixelRatio || 1) / context.getTransform().a;
  const shown = withDraft(shapes, draft);
  if (crop && !cropping) context.translate(-crop.x, -crop.y);
  paintBase(context, image, shown);
  for (const shape of shown) paintMark(context, shape, image);
  const outline = (box: Rect, handles: Point[]) => {
    context.lineWidth = 3 * pixel;
    context.strokeStyle = "#ffffff";
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.lineWidth = 1.5 * pixel;
    context.strokeStyle = "#2f7be5";
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.fillStyle = "#ffffff";
    for (const { x, y } of handles) {
      context.beginPath();
      context.arc(x, y, 6 * pixel, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  };
  const selected = shown.find(({ id }) => id === selectedId);
  if (cropping) {
    const box = cropDraft ?? crop ?? fullRect(image);
    context.fillStyle = "rgba(0, 0, 0, 0.55)";
    context.beginPath();
    context.rect(0, 0, image.width, image.height);
    context.rect(box.x, box.y, box.width, box.height);
    context.fill("evenodd");
    outline(box, corners(box));
  } else if (selected) outline(shapeBox(selected, image), handlesOf(selected, image));
}

const focusText = (element: HTMLElement | null) => element?.querySelector("textarea")?.select();

export default function Annotator() {
  const [settings, setSettings] = useState(DEFAULTS);
  const history = useUndoable<Doc>(() => sampleDoc(settings));
  const [selectedId, setSelectedId] = useState("");
  const [fresh, setFresh] = useState("");
  const [draft, setDraft] = useState<Shape | null>(null);
  const [cropDraft, setCropDraft] = useState<Rect | null>(null);
  const [double, setDouble] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const gesture = useRef<Gesture | null>(null);
  const load = useRef(0);

  const doc = history.value;
  const { image, shapes, crop } = doc;
  const { tool } = settings;
  const cropping = tool === "crop";
  const whole = fullRect(image);
  const view = cropping ? whole : (crop ?? whole);
  const cropBox = cropDraft ?? crop ?? whole;
  const selected = withDraft(shapes, draft).find(({ id }) => id === selectedId) ?? null;
  const kind: ToolName = selected?.kind ?? tool;
  const look = selected ? { ...settings, ...selected, [colorKey(selected.kind)]: selected.color } : settings;
  const color = look[colorKey(kind)];
  const at = selected ? shapes.findIndex(({ id }) => id === selected.id) : -1;

  const pickTool = (next: ToolName) => {
    setSettings((old) => ({ ...old, tool: next }));
    setSelectedId("");
    setCropDraft(null);
  };
  const select = (id: string) => {
    setSettings((old) => ({ ...old, tool: "select" }));
    setSelectedId(id);
    setFresh("");
  };
  const replace = (next: Shape, tag = "") => history.set((old) => ({ ...old, shapes: old.shapes.map((shape) => (shape.id === next.id ? next : shape)) }), tag);
  const add = (shape: Shape) => {
    history.set((old) => ({ ...old, shapes: [...old.shapes, shape] }));
    setSelectedId(shape.id);
    setFresh(shape.kind === "text" ? shape.id : "");
    setStatus(`${labelOf(shape.kind)} added.`);
  };
  /** Changes the selected mark, and what the next one will look like. */
  const restyle = (patch: Partial<Look>) => {
    const { color: paint, ...rest } = patch;
    setSettings((old) => ({ ...old, ...rest, ...(paint ? { [colorKey(kind)]: paint } : {}) }));
    if (selected) replace({ ...selected, ...patch }, `${Object.keys(patch).join()}:${selected.id}`);
  };
  const remove = () => {
    if (!selected) return;
    history.set((old) => ({ ...old, shapes: old.shapes.filter(({ id }) => id !== selected.id) }));
    setSelectedId("");
    setStatus(`${labelOf(selected.kind)} deleted. Undo brings it back.`);
  };
  const duplicate = () => {
    if (!selected) return;
    const step = 20 * unitOf(image);
    const copy = shift({ ...selected, id: crypto.randomUUID() }, step, step, image);
    add(copy.kind === "step" ? { ...copy, n: nextNumber } : copy);
    setFresh("");
  };
  const restack = (by: number) => history.set((old) => ({ ...old, shapes: moveItem(old.shapes, at, at + by) }));
  const nextNumber = clamp(Math.max(0, ...shapes.filter((shape) => shape.kind === "step").map(({ n }) => n)) + 1, 1, 999);

  const addToCentre = () => {
    if (tool === "select" || tool === "crop") return;
    const middle = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
    const [dx, dy] = [view.width * 0.15, view.height * 0.1];
    const flat = tool === "pen" || tool === "marker" ? 0 : dy;
    const points = tool === "text" || tool === "step" ? [middle] : [{ x: middle.x - dx, y: middle.y - flat }, { x: middle.x + dx, y: middle.y + flat }];
    add(makeShape(tool, points, settings, { text: tool === "text" ? NEW_TEXT : "", n: nextNumber }));
  };

  const applyCrop = () => {
    const area = wholeRect(cropBox, image);
    if (area.width < 8 || area.height < 8) return setError("That crop is too small. Keep at least 8 by 8 px.");
    setError("");
    history.set((old) => ({ ...old, crop: area.width === image.width && area.height === image.height ? null : area }));
    pickTool("select");
    setStatus(`Cropped to ${area.width} x ${area.height} px. The rest is only hidden, and comes back with Undo or the Crop tool.`);
  };

  const open = async (files: File[]) => {
    const ticket = ++load.current;
    setError("");
    setStatus("Opening...");
    const { images, errors } = await loadImages(files.slice(0, 1));
    if (ticket !== load.current) return;
    setError(errors.join(" "));
    const [next] = images;
    if (!next) return setStatus("Nothing changed.");
    history.set({ image: next, shapes: [], crop: null, sample: false });
    setSelectedId("");
    setCropDraft(null);
    if (cropping || tool === "select") pickTool("arrow");
    const reduced = next.width < next.originalWidth ? ` It was scaled down from ${next.originalWidth} x ${next.originalHeight} px so the browser can handle it.` : "";
    setStatus(`${next.name} is open at ${next.width} x ${next.height} px.${reduced}`);
  };

  const locate = (event: PointerEvent<HTMLCanvasElement>) => {
    const p = pointIn(event, event.currentTarget, view.width, view.height);
    return { x: p.x + view.x, y: p.y + view.y };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (gesture.current || event.button !== 0) return;
    const pointer = event.pointerId;
    const p = locate(event);
    const pixel = view.width / event.currentTarget.clientWidth;
    const near = (event.pointerType === "touch" ? 24 : 12) * pixel;
    const grab = (points: Point[]) => points.findIndex((point) => Math.hypot(point.x - p.x, point.y - p.y) <= near);
    const from = fit(p, view);
    const start = (next: Gesture) => {
      event.currentTarget.setPointerCapture(pointer);
      gesture.current = next;
    };
    if (cropping) {
      const handle = grab(corners(cropBox));
      const all = cropBox.width === whole.width && cropBox.height === whole.height;
      if (handle >= 0) start({ type: "crop", pointer, from, box: cropBox, handle });
      else if (!all && inside(cropBox, p)) start({ type: "crop-move", pointer, from, box: cropBox });
      else start({ type: "crop", pointer, from, box: { ...from, width: 0, height: 0 }, handle: 2 });
      return;
    }
    const handle = selected ? grab(handlesOf(selected, image)) : -1;
    if (selected && handle >= 0) return start({ type: "resize", pointer, from, shape: selected, handle });
    const order = [...shapes.filter(isCover), ...shapes.filter((shape) => !isCover(shape))].reverse();
    const hit = order.find((shape) => (tool === "select" || (tool === "text" && shape.kind === "text")) && hitShape(shape, p, near / 2, image));
    if (tool === "select" || hit) {
      setSelectedId(hit?.id ?? "");
      setFresh(tool === "text" && hit ? hit.id : "");
      if (hit) start({ type: "move", pointer, from: p, shape: hit });
      return;
    }
    const single = tool === "text" || tool === "step" || tool === "pen" || tool === "marker";
    const shape = makeShape(tool, single ? [from] : [from, from], settings, { text: tool === "text" ? NEW_TEXT : "", n: nextNumber });
    setSelectedId("");
    start({ type: "draw", pointer, from, shape });
    setDraft(shape);
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const now = gesture.current;
    if (!now || now.pointer !== event.pointerId) return;
    const p = locate(event);
    const kept = fit(p, view);
    if (now.type === "crop") return setCropDraft(resizeBox(now.box, now.handle, kept, event.shiftKey));
    if (now.type === "crop-move") {
      const { box, from } = now;
      return setCropDraft({ ...box, x: clamp(box.x + p.x - from.x, 0, whole.width - box.width), y: clamp(box.y + p.y - from.y, 0, whole.height - box.height) });
    }
    if (now.type === "move") return setDraft(shift(now.shape, p.x - now.from.x, p.y - now.from.y, image));
    if (now.type === "resize") return setDraft(resize(now.shape, now.handle, kept, event.shiftKey, image));
    const { shape } = now;
    let points = [now.from, kept];
    if (shape.kind === "text" || shape.kind === "step") points = [kept];
    else if (shape.kind === "pen" || (shape.kind === "marker" && !event.shiftKey)) points = [...shape.points, kept];
    else if (event.shiftKey) points = [now.from, (["arrow", "line", "marker"].includes(shape.kind) ? snapAngle : snapSquare)(now.from, kept)];
    const next = { ...shape, points };
    if (shape.kind === "pen" || (shape.kind === "marker" && !event.shiftKey)) gesture.current = { ...now, shape: next };
    setDraft(next);
  };

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const now = gesture.current;
    if (!now || now.pointer !== event.pointerId) return;
    gesture.current = null;
    setDraft(null);
    if (event.type === "pointercancel" || now.type === "crop" || now.type === "crop-move" || !draft) return;
    if (now.type !== "draw") return replace(draft);
    const { width, height } = boundsOf(draft.points);
    const pixel = view.width / event.currentTarget.clientWidth;
    if (!["text", "step", "pen"].includes(draft.kind) && Math.max(width, height) < 5 * pixel) return setStatus(`Drag on the picture to draw: ${labelOf(draft.kind)}.`);
    add(draft);
  };

  const onKeys = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.key === "Escape" && !gesture.current) {
      setSelectedId("");
      setCropDraft(null);
      return;
    }
    const match = settings.keys && TOOLS.find(({ key }) => key === event.key.toUpperCase());
    if (match && !event.repeat) pickTool(match.name);
  };
  const latestKeys = useRef(onKeys);
  useEffect(() => {
    latestKeys.current = onKeys;
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => latestKeys.current(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);

  const draw = useCallback(
    (context: CanvasRenderingContext2D) => paintPreview(context, doc, draft, selectedId, cropping, cropDraft),
    [doc, draft, selectedId, cropping, cropDraft],
  );

  const area = wholeRect(crop ?? whole, image);
  const wanted = double ? 2 : 1;
  const scale = wanted * safeScale(area.width * wanted, area.height * wanted);
  const render = useCallback(() => renderAnnotated(doc.image, doc.shapes, doc.crop, scale), [doc, scale]);
  const stem = image.name.replace(/\.[^.]+$/, "") || "image";

  const downloadZip = async () => {
    setZipping(true);
    setError("");
    try {
      const files = [
        { name: `${stem}-annotated.png`, blob: await canvasToBlob(render(), "png") },
        { name: `${stem}-original.png`, blob: await canvasToBlob(image.source, "png") },
      ];
      downloadBlob(await zipBlobs(files, 0), `${stem}-annotated.zip`);
      trackEvent("tool_download", { tool: TOOL, type: "zip" });
    } catch (reason) {
      setError(messageOf(reason));
      trackEvent("tool_error", { tool: TOOL, error_code: "zip" });
    }
    setZipping(false);
  };

  const setBox = (patch: Partial<Rect>) => {
    if (!selected) return;
    const from = shapeBox(selected, image);
    replace({ ...selected, points: scalePoints(selected.points, from, { ...from, ...patch }) }, `box:${selected.id}`);
  };
  const setEnd = (index: number, patch: Partial<Point>) => {
    if (selected) replace({ ...selected, points: selected.points.map((point, i) => (i === index ? { ...point, ...patch } : point)) }, `end:${selected.id}`);
  };
  const box = selected && shapeBox(selected, image);
  const straight = kind === "arrow" || kind === "line";
  const lined = straight || kind === "rect" || kind === "ellipse" || kind === "pen" || kind === "marker";
  const hides = kind === "blur" || kind === "pixelate";

  return (
    <Desk
      label="Image annotator"
      accept={IMAGE_ACCEPT}
      onFiles={open}
      status={status}
      error={error}
      toolbar={
        <>
          <FileButton label="Open image" accept={IMAGE_ACCEPT} onFiles={open} primary />
          {TOOLS.map(({ name, label, key }) => (
            <button key={name} type="button" aria-pressed={tool === name} title={settings.keys ? `${label} (${key})` : label} onClick={() => pickTool(name)}>
              {label}
            </button>
          ))}
          <UndoButtons history={history} />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              load.current++;
              setSettings(DEFAULTS);
              history.set(sampleDoc(DEFAULTS));
              setSelectedId("");
              setCropDraft(null);
              setDouble(false);
              setError("");
              setStatus("Back to the sample and the first settings. Undo brings your picture back.");
            }}
          >
            Reset
          </button>
        </>
      }
      tray={
        <>
          {selected && !draft && (
            <div className="tk-actions" role="group" aria-label={`Selected: ${labelOf(selected.kind)}`}>
              <button type="button" className="gd-mini" onClick={duplicate}>
                Duplicate
              </button>
              <button type="button" className="gd-mini" disabled={isCover(selected) || at === shapes.length - 1} onClick={() => restack(1)}>
                Bring forward
              </button>
              <button type="button" className="gd-mini" disabled={isCover(selected) || at < 1} onClick={() => restack(-1)}>
                Send back
              </button>
              <button type="button" className="gd-mini" onClick={remove}>
                Delete
              </button>
            </div>
          )}
          {selected?.kind === "text" && (
            <div key={selected.id} ref={fresh === selected.id && !draft ? focusText : undefined}>
              <TextField label="Text on the picture" rows={2} value={selected.text} onChange={(text) => replace({ ...selected, text }, `text:${selected.id}`)} />
            </div>
          )}
          {cropping && (
            <>
              <div className="tk-actions" role="group" aria-label="Crop">
                <button type="button" className="gd-mini" onClick={applyCrop}>
                  Apply crop
                </button>
                <button type="button" className="gd-mini" onClick={() => pickTool("select")}>
                  Cancel
                </button>
                <button type="button" className="gd-mini" onClick={() => setCropDraft(whole)}>
                  Whole picture
                </button>
              </div>
              <p className="tk-muted">Drag over the part to keep, then press Apply crop.</p>
            </>
          )}
          {hides && (
            <p className="gd-warning">
              Blur can sometimes be reversed, and light pixelation can be guessed. For passwords and account numbers use a solid box, or pixelate at 24 px or more.{" "}
              {selected && (
                <button type="button" className="gd-mini" onClick={() => replace({ ...selected, kind: "solid", color: settings.coverColor })}>
                  Change to a solid box
                </button>
              )}
            </p>
          )}
        </>
      }
      panel={
        <>
          <PanelSection title={selected ? `Selected: ${labelOf(selected.kind).toLowerCase()}` : `Style: ${labelOf(tool).toLowerCase()}`} open>
            {kind === "select" && <p className="tk-muted">Click a mark to move, resize or restyle it.</p>}
            {cropping && (
              <div className="gd-row">
                <NumberField label="Left" unit="px" min={0} max={image.width - 8} value={Math.round(cropBox.x)} onChange={(x) => setCropDraft({ ...cropBox, x, width: Math.min(cropBox.width, image.width - x) })} />
                <NumberField label="Top" unit="px" min={0} max={image.height - 8} value={Math.round(cropBox.y)} onChange={(y) => setCropDraft({ ...cropBox, y, height: Math.min(cropBox.height, image.height - y) })} />
                <NumberField label="Width" unit="px" min={8} max={Math.max(8, Math.round(image.width - cropBox.x))} value={Math.round(cropBox.width)} onChange={(width) => setCropDraft({ ...cropBox, width })} />
                <NumberField label="Height" unit="px" min={8} max={Math.max(8, Math.round(image.height - cropBox.y))} value={Math.round(cropBox.height)} onChange={(height) => setCropDraft({ ...cropBox, height })} />
              </div>
            )}
            {!hides && kind !== "select" && !cropping && (
              <>
                <div className="gd-swatches" role="group" aria-label="Colour">
                  {COLORS.map(({ name, value }) => (
                    <button key={value} type="button" aria-label={name} title={name} aria-pressed={color.toLowerCase() === value} onClick={() => restyle({ color: value })}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect width="24" height="24" rx="4" fill={value} />
                      </svg>
                    </button>
                  ))}
                </div>
                <ColorField label="Custom colour" value={color} onChange={(value) => restyle({ color: value })} />
              </>
            )}
            {lined && <Slider label="Line width" min={2} max={24} step={1} unit="px" value={look.width} onChange={(width) => restyle({ width })} />}
            {(kind === "rect" || kind === "ellipse") && <Toggle label="Tint the inside" hint="A light tint. Use Solid box to hide something." checked={look.fill} onChange={(fill) => restyle({ fill })} />}
            {straight && <Toggle label="Shadow" checked={look.shadow} onChange={(shadow) => restyle({ shadow })} />}
            {(kind === "text" || kind === "step") && <Slider label={kind === "text" ? "Text size" : "Badge size"} min={14} max={96} step={1} unit="px" value={look.size} onChange={(size) => restyle({ size })} />}
            {kind === "text" && (
              <>
                <Toggle label="Bold" checked={look.bold} onChange={(bold) => restyle({ bold })} />
                <Toggle label="Coloured background" checked={look.pill} onChange={(pill) => restyle({ pill })} />
              </>
            )}
            {selected?.kind === "step" && <NumberField label="Number" min={0} max={999} value={selected.n} onChange={(n) => replace({ ...selected, n }, `n:${selected.id}`)} />}
            {hides && <Slider label="Strength" min={8} max={32} step={1} unit="px" value={look.block} onChange={(block) => restyle({ block })} hint="Size of the averaged blocks. Higher hides more." />}
            {tool !== "select" && !cropping && (
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={addToCentre}>
                Add {labelOf(tool).toLowerCase()} to the centre
              </button>
            )}
          </PanelSection>
          <PanelSection title={`Marks on the picture (${shapes.length})`}>
            {!shapes.length && <p className="tk-muted">Nothing yet. Pick a tool and drag on the picture.</p>}
            <div className="tk-actions">
              {shapes.map((shape, index) => (
                <button key={shape.id} type="button" className="gd-mini" aria-pressed={shape.id === selectedId} onClick={() => select(shape.id)}>
                  {index + 1}. {labelOf(shape.kind)}
                  {shape.kind === "step" ? ` ${shape.n}` : ""}
                </button>
              ))}
            </div>
            {selected && box && (
              <div className="gd-row">
                {straight ? (
                  selected.points.map((point, index) => [
                    <NumberField key={`x${index}`} label={index ? "End, from left" : "Start, from left"} unit="px" min={0} max={image.width} value={Math.round(point.x)} onChange={(x) => setEnd(index, { x })} />,
                    <NumberField key={`y${index}`} label={index ? "End, from top" : "Start, from top"} unit="px" min={0} max={image.height} value={Math.round(point.y)} onChange={(y) => setEnd(index, { y })} />,
                  ])
                ) : (
                  <>
                    <NumberField label="From left" unit="px" min={0} max={image.width} value={Math.round(box.x)} onChange={(x) => setBox({ x })} />
                    <NumberField label="From top" unit="px" min={0} max={image.height} value={Math.round(box.y)} onChange={(y) => setBox({ y })} />
                    {selected.kind !== "text" && selected.kind !== "step" && (
                      <>
                        <NumberField label="Mark width" unit="px" min={1} max={image.width} value={Math.round(box.width)} onChange={(width) => setBox({ width })} />
                        <NumberField label="Mark height" unit="px" min={1} max={image.height} value={Math.round(box.height)} onChange={(height) => setBox({ height })} />
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </PanelSection>
          <PanelSection title="Keyboard shortcuts">
            <Toggle label="Single letter shortcuts" checked={settings.keys} onChange={(keys) => setSettings((old) => ({ ...old, keys }))} />
            <ul className="tk-muted">
              {TOOLS.map(({ name, label, key }) => (
                <li key={name}>
                  <kbd>{key}</kbd> {label}
                </li>
              ))}
              <li>
                <kbd>Shift</kbd> while drawing: 15 degree steps, or equal sides
              </li>
              <li>
                <kbd>Arrow keys</kbd> on the picture: move the selected mark, 10 px with <kbd>Shift</kbd>
              </li>
              <li>
                <kbd>Delete</kbd> on the picture: remove the selected mark
              </li>
              <li>
                <kbd>Ctrl</kbd> + <kbd>Z</kbd> Undo, <kbd>Ctrl</kbd> + <kbd>V</kbd> Paste an image, <kbd>Esc</kbd> Deselect
              </li>
            </ul>
          </PanelSection>
          <PanelSection title="Export" open>
            <ExportBar tool={TOOL} name={`${stem}-annotated`} render={render} signature={render} formats={["png", "jpg"]}>
              <p className="tk-muted">
                Result: {Math.round(area.width * scale)} x {Math.round(area.height * scale)} px
              </p>
              <Toggle
                label="Export at 2x"
                hint={scale < wanted ? "This picture is too big for that. It exports at the largest size this browser can draw." : "Sharper text and arrows. The photo itself gains no detail."}
                checked={double}
                onChange={setDouble}
              />
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" disabled={zipping} onClick={downloadZip}>
                {zipping ? "Packing..." : "Download ZIP with the original"}
              </button>
              {(crop || shapes.some(isCover)) && <p className="gd-warning">The ZIP also holds the original picture, with nothing hidden. Do not share it if you covered something.</p>}
            </ExportBar>
          </PanelSection>
        </>
      }
    >
      <Stage
        width={view.width}
        height={view.height}
        draw={draw}
        label={`${doc.sample ? "Sample picture" : image.name} with ${shapes.length} marks. Arrow keys move the selected mark.`}
        role="application"
        tabIndex={0}
        style={{ touchAction: "none", cursor: tool === "select" ? "default" : "crosshair" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(event) => {
          if (!selected) return;
          const step = event.shiftKey ? 10 : 1;
          const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
          if (move) replace(shift(selected, move[0], move[1], image), `nudge:${selected.id}`);
          else if (event.key === "Delete" || event.key === "Backspace") remove();
          else return;
          event.preventDefault();
        }}
      />
    </Desk>
  );
}
