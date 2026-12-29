"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { downloadBlob } from "#shared/core";
import { Select, Slider } from "#shared/ui";
import { BesideUndo, ColorField, Desk, FileButton, NumberField, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { FilmStrip, thumbUrl } from "../desk/FilmStrip.tsx";
import { moveItem, useUndoable } from "../desk/hooks.ts";
import { sampleSet } from "../desk/samples.ts";
import { pointIn, Stage } from "../desk/Stage.tsx";
import {
  canvasToBlob,
  context2d,
  fitRect,
  IMAGE_ACCEPT,
  isRtl,
  loadImage,
  loadImages,
  makeCanvas,
  paintBackground,
  roundedRect,
  safeScale,
  type LoadedImage,
} from "../../lib/export/canvas.ts";
import { coverFit, countCells, layoutRects, moveDivider, PLACED, snap, templateById, TEMPLATES, type Divider, type LayoutRect, type Placement, type Split } from "../../lib/layout/layout.ts";
import {
  addPhotos,
  captionHeight,
  collageRects,
  MAX_PHOTOS,
  newCell,
  newCollage,
  pad,
  parseProject,
  type Cell,
  type CollageDoc,
  type ProjectImage,
} from "../../lib/layout/collage.ts";
import "./collage.css";

type Images = Record<string, LoadedImage>;
type Drag =
  | { kind: "photo"; cell: number; from: Placement; placed: Placement; x: number; y: number; over: number | null }
  | { kind: "rect"; cell: number; from: LayoutRect; rect: LayoutRect; x: number; y: number }
  | { kind: "pinch"; cell: number; from: Placement; placed: Placement; apart: number };

const SIZES = [
  ["1080x1080", "Square 1080 x 1080"],
  ["1080x1350", "Portrait 1080 x 1350"],
  ["1080x1920", "Story 1080 x 1920"],
  ["1920x1080", "Landscape 1920 x 1080"],
  ["2480x3508", "A4 print 2480 x 3508"],
  ["2550x3300", "Letter print 2550 x 3300"],
] as const;
const COUNTS = [...new Set(TEMPLATES.map((template) => template.count))];
const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'/%3E";
const FONT = "Poppins, 'Noto Naskh Arabic', system-ui, sans-serif";
const isSample = (id: string) => id.startsWith("sample-");
const sampleId = (index: number) => `sample-${index}`;

const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const percent = (rect: LayoutRect, doc: CollageDoc) => ({
  left: `${(rect.x / doc.width) * 100}%`,
  top: `${(rect.y / doc.height) * 100}%`,
  width: `${(rect.w / doc.width) * 100}%`,
  height: `${(rect.h / doc.height) * 100}%`,
});

function startDoc(): CollageDoc {
  const base = newCollage();
  const query = new URLSearchParams(location.search);
  const number = (name: string, min: number, max: number, fallback: number) => {
    const value = Number(query.get(name));
    return query.has(name) && Number.isFinite(value) ? Math.round(limit(value, min, max)) : fallback;
  };
  const template = templateById(query.get("t") ?? base.templateId, 4);
  const gap = number("gap", 0, 80, base.gap);
  return {
    ...base,
    tree: template.tree,
    templateId: template.id,
    picked: query.has("t"),
    width: number("w", 100, 8000, base.width),
    height: number("h", 100, 8000, base.height),
    gap,
    border: gap,
    cells: Array.from({ length: template.count }, (_, i) => newCell(sampleId(i))),
  };
}

function drawCollage(context: CanvasRenderingContext2D, doc: CollageDoc, images: Images) {
  const { width, height } = doc;
  const first = doc.cells.map((cell) => (cell.image ? images[cell.image] : undefined)).find(Boolean);
  if (doc.bg.type === "blur" && first) {
    // Shrinking then enlarging blurs everywhere; canvas filters are missing in older Safari.
    let small = makeCanvas(48, 48);
    context2d(small).drawImage(first.source, 0, 0, 48, 48);
    for (const side of [12, 48, 192]) {
      const next = makeCanvas(side, side);
      const paint = context2d(next);
      paint.imageSmoothingQuality = "high";
      paint.drawImage(small, 0, 0, side, side);
      small = next;
    }
    const box = fitRect(first.width, first.height, { x: 0, y: 0, width, height }, "cover");
    context.imageSmoothingQuality = "high";
    context.drawImage(small, box.x, box.y, box.width, box.height);
  } else paintBackground(context, { ...doc.bg, type: doc.bg.type === "blur" ? "solid" : doc.bg.type }, width, height);

  const { cells } = collageRects(doc);
  cells.forEach((rect, i) => {
    const cell = doc.cells[i];
    const image = cell?.image ? images[cell.image] : undefined;
    if (!cell || !image) return;
    const box = { x: rect.x, y: rect.y, width: rect.w, height: rect.h };
    if (doc.shadow) {
      context.save();
      context.shadowColor = "rgb(0 0 0 / 0.35)";
      // Shadows ignore the canvas scale, so scale them by hand.
      const scale = context.getTransform().a;
      context.shadowBlur = doc.shadow * scale;
      context.shadowOffsetY = (doc.shadow / 3) * scale;
      context.fillStyle = "#ffffff";
      roundedRect(context, box, doc.radius);
      context.fill();
      context.restore();
    }
    context.save();
    roundedRect(context, box, doc.radius);
    context.clip();
    const fit = coverFit(image.width, image.height, rect, cell.placed);
    context.imageSmoothingQuality = "high";
    context.translate(rect.x + fit.x + fit.w / 2, rect.y + fit.y + fit.h / 2);
    context.rotate((cell.placed.rotate * Math.PI) / 180);
    if (cell.placed.flip) context.scale(-1, 1);
    const [w, h] = [image.width * fit.scale, image.height * fit.scale];
    context.drawImage(image.source, -w / 2, -h / 2, w, h);
    context.restore();
    if (doc.cellBorder) {
      const half = doc.cellBorder / 2;
      context.strokeStyle = cell.border;
      context.lineWidth = doc.cellBorder;
      roundedRect(context, { x: box.x + half, y: box.y + half, width: Math.max(1, box.width - doc.cellBorder), height: Math.max(1, box.height - doc.cellBorder) }, Math.max(0, doc.radius - half));
      context.stroke();
    }
  });

  const text = doc.caption.text.trim();
  if (!text) return;
  const bar = captionHeight(doc);
  context.save();
  context.direction = isRtl(text) ? "rtl" : "ltr";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = doc.caption.color;
  context.font = `600 ${doc.caption.size}px ${FONT}`;
  const wide = context.measureText(text).width;
  const room = width * 0.92;
  if (wide > room) context.font = `600 ${(doc.caption.size * room) / wide}px ${FONT}`;
  context.fillText(text, width / 2, doc.caption.pos === "top" ? doc.border / 2 + bar / 2 : height - bar / 2 - doc.border / 2);
  context.restore();
}

function Diagram({ tree }: { tree: Split }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {layoutRects(tree, 40, 40, 2, 1).cells.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx="1.5" fill="currentColor" opacity="0.75" />
      ))}
    </svg>
  );
}

function DividerHandle({ divider, doc, onStart, onMove }: { divider: Divider; doc: CollageDoc; onStart: () => Split; onMove: (from: Split, divider: Divider, fraction: number) => void }) {
  const start = useRef<{ tree: Split; x: number; y: number } | null>(null);
  const across = divider.dir === "row";
  const { rect } = divider;
  const place = across
    ? { left: `${((rect.x + rect.w / 2) / doc.width) * 100}%`, top: `${(rect.y / doc.height) * 100}%`, height: `${(rect.h / doc.height) * 100}%` }
    : { top: `${((rect.y + rect.h / 2) / doc.height) * 100}%`, left: `${(rect.x / doc.width) * 100}%`, width: `${(rect.w / doc.width) * 100}%` };
  const at = (event: PointerEvent<HTMLDivElement>) => {
    const stage = event.currentTarget.parentElement;
    return stage ? pointIn(event, stage, doc.width, doc.height) : { x: 0, y: 0 };
  };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowLeft: across ? -1 : 0, ArrowRight: across ? 1 : 0, ArrowUp: across ? 0 : -1, ArrowDown: across ? 0 : 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    onMove(onStart(), divider, step * (event.shiftKey ? 0.05 : 0.01));
  };
  return (
    <div
      className="col-divider"
      style={place}
      role="separator"
      tabIndex={0}
      aria-orientation={across ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(((across ? rect.x : rect.y) / (across ? doc.width : doc.height)) * 100)}
      aria-label="Resize the photos on both sides"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { tree: onStart(), ...at(event) };
      }}
      onPointerMove={(event) => {
        if (!start.current) return;
        const now = at(event);
        onMove(start.current.tree, divider, (across ? now.x - start.current.x : now.y - start.current.y) / divider.span);
      }}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
      onKeyDown={keys}
    />
  );
}

export default function Collage() {
  const history = useUndoable<CollageDoc>(startDoc);
  const { value: doc, set } = history;
  // Pictures are never dropped from this map, so undo can always bring one back.
  const [images, setImages] = useState<Images>(() => {
    const scenes = sampleSet(6);
    return Object.fromEntries(Array.from({ length: MAX_PHOTOS }, (_, i) => [sampleId(i), { ...scenes[i % scenes.length], id: sampleId(i) } as LoadedImage]));
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [allLayouts, setAllLayouts] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<ReactNode>("");
  const [busy, setBusy] = useState(false);
  const [embed, setEmbed] = useState(true);
  const [exportScale, setExportScale] = useState(1);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const surface = useRef<HTMLDivElement>(null);

  const patch = useCallback((change: Partial<CollageDoc>, tag = "") => set((now) => ({ ...now, ...change }), tag), [set]);
  const patchCell = useCallback(
    (index: number, change: Partial<Cell>, tag = "") => set((now) => ({ ...now, cells: now.cells.map((cell, i) => (i === index ? { ...cell, ...change } : cell)) }), tag),
    [set],
  );

  // What is on screen while a finger or mouse is down. It becomes one undo step on release.
  const live = useMemo<CollageDoc>(() => {
    if (!drag) return doc;
    if (drag.kind === "rect") return { ...doc, free: doc.free?.map((rect, i) => (i === drag.cell ? drag.rect : rect)) ?? null };
    return { ...doc, cells: doc.cells.map((cell, i) => (i === drag.cell ? { ...cell, placed: drag.placed } : cell)) };
  }, [doc, drag]);
  const { cells: rects, dividers } = useMemo(() => collageRects(live), [live]);
  const draw = useCallback((context: CanvasRenderingContext2D) => drawCollage(context, live, images), [live, images]);

  const add = async (files: File[], at?: number) => {
    setError("");
    const project = files.find((file) => file.name.endsWith(".json"));
    if (project) return openProject(project);
    setBusy(true);
    const room = MAX_PHOTOS - doc.cells.filter((cell) => cell.image && !isSample(cell.image)).length + (at === undefined ? 0 : 1);
    const { images: loaded, errors } = await loadImages(files.slice(0, room));
    if (files.length > room) errors.push(`A collage holds up to ${MAX_PHOTOS} photos. The rest were left out.`);
    setBusy(false);
    setError(errors.join(" "));
    if (!loaded.length) return;
    setImages((now) => ({ ...now, ...Object.fromEntries(loaded.map((image) => [image.id, image])) }));
    set((now) => addPhotos(now, loaded.map((image) => image.id), isSample, at));
    setStatus(
      <>
        <span className="tk-sr-only">{`${loaded.length} ${loaded.length === 1 ? "photo" : "photos"} added. `}</span>
        {loaded.length > 12 && innerWidth < 720 && "More than 12 photos can be slow on a phone."}
      </>,
    );
  };

  const openProject = async (file: File) => {
    try {
      const { doc: next, images: packed } = parseProject(await file.text());
      const opened: Images = {};
      for (const image of packed) {
        const bytes = Uint8Array.from(atob(image.data.slice(image.data.indexOf(",") + 1)), (c) => c.charCodeAt(0));
        opened[image.id] = { ...(await loadImage(new Blob([bytes], { type: image.data.slice(5, image.data.indexOf(";")) }), image.name)), id: image.id };
      }
      setImages((now) => ({ ...now, ...opened }));
      set(next);
      setSelected(null);
      setStatus(packed.length ? "Project opened." : "Project opened without photos. Add them again and they fill the cells in order.");
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const saveProject = async () => {
    try {
      const packed: ProjectImage[] = [];
      // Samples get their own ids on saving so they come back as ordinary photos.
      const ids = new Map([...new Set(doc.cells.flatMap((cell) => (cell.image ? [cell.image] : [])))].map((id) => [id, crypto.randomUUID()]));
      if (embed) {
        for (const [id, saved] of ids) {
          const image = images[id];
          if (!image) continue;
          const blob = await canvasToBlob(image.source, "webp", 92);
          const data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`"${image.name}" could not be packed into the project.`));
            reader.readAsDataURL(blob);
          });
          packed.push({ id: saved, name: image.name, data });
        }
      }
      const cells = doc.cells.map((cell) => ({ ...cell, image: cell.image ? ids.get(cell.image) : null }));
      downloadBlob(new Blob([JSON.stringify({ app: "gifdesk-collage", version: 1, doc: { ...doc, cells }, images: packed })], { type: "application/json" }), "collage.gifdesk.json");
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  /** Switches layout, keeping your photos; samples only stand in while there are none. */
  const applyTemplate = (id: string) => {
    const template = templateById(id, doc.cells.length || 4);
    const { count } = template;
    setSelected(null);
    set((now) => {
      const samples = now.cells.every((cell) => !cell.image || isSample(cell.image)) && now.cells.some((cell) => cell.image);
      const cells = samples ? Array.from({ length: count }, (_, i) => newCell(sampleId(i))) : pad(now.cells.filter((cell, i) => cell.image || i < count), count);
      return { ...now, free: null, picked: true, tree: template.tree, templateId: template.id, cells };
    });
  };

  /* ---------- Pointer work ---------- */
  const cellAt = (point: { x: number; y: number }) => rects.reduce((found, r, i) => (point.x >= r.x && point.y >= r.y && point.x < r.x + r.w && point.y < r.y + r.h ? i : found), -1);
  const apart = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1;
  };
  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const point = pointIn(event, event.currentTarget, doc.width, doc.height);
    pointers.current.set(event.pointerId, point);
    const index = cellAt(point);
    const wasSelected = index === selected;
    if (pointers.current.size === 2 && selected !== null && doc.cells[selected]?.image) {
      const { placed } = doc.cells[selected];
      setDrag({ kind: "pinch", cell: selected, from: placed, placed, apart: apart() });
      return;
    }
    setSelected(index < 0 ? null : index);
    const cell = doc.cells[index];
    // The first touch only selects, so a finger can still scroll the page past the collage.
    if (!cell || (event.pointerType === "touch" && !wasSelected)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = doc.free?.[index];
    if (rect) setDrag({ kind: "rect", cell: index, from: rect, rect, ...point });
    else if (cell.image) setDrag({ kind: "photo", cell: index, from: cell.placed, placed: cell.placed, ...point, over: null });
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drag || !pointers.current.has(event.pointerId)) return;
    const point = pointIn(event, event.currentTarget, doc.width, doc.height);
    pointers.current.set(event.pointerId, point);
    if (drag.kind === "pinch") {
      setDrag({ ...drag, placed: { ...drag.from, zoom: limit((drag.from.zoom * apart()) / Math.max(1, drag.apart), 1, 4) } });
    } else if (drag.kind === "rect") {
      const x = snap(drag.from.x * doc.width + point.x - drag.x) / doc.width;
      const y = snap(drag.from.y * doc.height + point.y - drag.y) / doc.height;
      setDrag({ ...drag, rect: { ...drag.from, x: limit(x, 0.05 - drag.from.w, 0.95), y: limit(y, 0.05 - drag.from.h, 0.95) } });
    } else {
      const image = images[doc.cells[drag.cell]?.image ?? ""];
      const rect = rects[drag.cell];
      if (!image || !rect) return;
      const fit = coverFit(image.width, image.height, rect, drag.from);
      const over = cellAt(point);
      setDrag({
        ...drag,
        over: over >= 0 && over !== drag.cell ? over : null,
        placed: {
          ...drag.from,
          panX: fit.slackX > 0.5 ? limit(drag.from.panX + (point.x - drag.x) / fit.slackX, -1, 1) : drag.from.panX,
          panY: fit.slackY > 0.5 ? limit(drag.from.panY + (point.y - drag.y) / fit.slackY, -1, 1) : drag.from.panY,
        },
      });
    }
  };
  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(event.pointerId);
    if (!drag) return;
    if (drag.kind === "photo" && drag.over !== null) {
      const { cell, over } = drag;
      set((now) => {
        const cells = [...now.cells];
        const [a, b] = [cells[cell], cells[over]];
        if (!a || !b) return now;
        [cells[cell], cells[over]] = [b, a];
        return { ...now, cells };
      });
      setSelected(over);
      setStatus("Photos swapped.");
    } else if (drag.kind === "rect") {
      if (drag.rect !== drag.from) patch({ free: live.free });
    } else if (drag.placed !== drag.from) patchCell(drag.cell, { placed: drag.placed });
    setDrag(null);
  };
  const cancel = (event: PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(event.pointerId);
    setDrag(null);
  };

  const current = selected === null ? undefined : doc.cells[selected];
  const currentRect = selected === null ? undefined : rects[selected];
  const picture = current?.image ? images[current.image] : undefined;
  const zoomTo = useCallback((zoom: number) => selected !== null && current && patchCell(selected, { placed: { ...current.placed, zoom: limit(zoom, 1, 4) } }, "zoom"), [selected, current, patchCell]);
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    // React listens for wheel passively, so preventDefault needs a listener of our own.
    const wheel = (event: WheelEvent) => {
      if (!current?.image || !currentRect || !(event.target instanceof HTMLCanvasElement)) return;
      const p = pointIn(event, event.target, doc.width, doc.height);
      if (p.x < currentRect.x || p.y < currentRect.y || p.x > currentRect.x + currentRect.w || p.y > currentRect.y + currentRect.h) return;
      event.preventDefault();
      zoomTo(current.placed.zoom * Math.exp(-event.deltaY * 0.0015));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [current, currentRect, doc.width, doc.height, zoomTo]);

  const resize = (event: PointerEvent<HTMLButtonElement>) => {
    const from = selected === null ? undefined : doc.free?.[selected];
    const stage = event.currentTarget.parentElement;
    if (!from || !stage || !event.currentTarget.hasPointerCapture(event.pointerId) || selected === null) return;
    const point = pointIn(event, stage, doc.width, doc.height);
    const w = limit(snap(point.x - from.x * doc.width) / doc.width, 0.05, 2);
    const h = limit(snap(point.y - from.y * doc.height) / doc.height, 0.05, 2);
    patch({ free: doc.free?.map((rect, i) => (i === selected ? { ...rect, w, h } : rect)) ?? null }, "resize");
  };
  const setRect = (key: keyof LayoutRect, pixels: number) => {
    const side = key === "x" || key === "w" ? doc.width : doc.height;
    patch({ free: doc.free?.map((rect, i) => (i === selected ? { ...rect, [key]: pixels / side } : rect)) ?? null }, `rect-${key}`);
  };

  const remove = (index: number) => {
    set((now) => {
      const cells = now.cells.filter((_, i) => i !== index);
      if (now.free) return { ...now, cells, free: now.free.filter((_, i) => i !== index) };
      if (!cells.length) return { ...now, cells: [newCell()], tree: templateById("", 1).tree, templateId: templateById("", 1).id };
      if (now.cells.length > countCells(now.tree)) return { ...now, cells };
      const next = templateById("", cells.length);
      return { ...now, cells, tree: next.tree, templateId: next.id };
    });
    setSelected(null);
  };
  const reorder = (from: number, to: number) => set((now) => ({ ...now, cells: moveItem(now.cells, from, to) }));

  /* ---------- Warnings and export ---------- */
  const soft = rects.flatMap((rect, i) => {
    const image = images[doc.cells[i]?.image ?? ""];
    const cell = doc.cells[i];
    return image && cell && coverFit(image.width, image.height, rect, cell.placed).scale * exportScale > 1.5 ? [i] : [];
  });
  const empty = rects.filter((_, i) => !doc.cells[i]?.image).length;
  const waiting = doc.cells.slice(rects.length).filter((cell) => cell.image).length;
  const scale = exportScale * safeScale(doc.width * exportScale, doc.height * exportScale);
  const render = () => {
    const canvas = makeCanvas(Math.round(doc.width * scale), Math.round(doc.height * scale));
    const context = context2d(canvas);
    context.scale(canvas.width / doc.width, canvas.height / doc.height);
    drawCollage(context, doc, images);
    return canvas;
  };
  const strip = doc.cells.map((cell, i) => {
    const image = cell.image ? images[cell.image] : undefined;
    return { id: cell.id, thumb: image ? thumbOf(image) : BLANK, label: image ? `Photo ${i + 1}: ${image.name}` : `Empty cell ${i + 1}`, note: i >= rects.length ? "Not placed" : image ? undefined : "Empty" };
  });
  const size = `${doc.width}x${doc.height}`;
  const sizeKnown = SIZES.some(([value]) => value === size);

  const templateButton = (template: (typeof TEMPLATES)[number]) => (
    <button key={template.id} type="button" aria-pressed={!doc.free && doc.templateId === template.id} aria-label={`${template.name}, ${template.count} ${template.count === 1 ? "photo" : "photos"}`} title={template.name} onClick={() => applyTemplate(template.id)}>
      <Diagram tree={template.tree} />
    </button>
  );

  return (
    <Desk
      label="Collage maker"
      accept={`${IMAGE_ACCEPT},.json`}
      multiple
      onFiles={(files) => void add(files)}
      status={busy ? "Opening your photos..." : status}
      error={
        error && (
          <>
            {error}
            {/HEIC/.test(error) && (
              <>
                {" "}
                <a href="https://imgshrink.netlify.app/">Image Studio</a> can convert it.
              </>
            )}
          </>
        )
      }
      toolbar={
        <>
          <FileButton label="Add image" accept={IMAGE_ACCEPT} multiple primary slim onFiles={(files) => void add(files)} />
          <UndoButtons history={history} />
          <BesideUndo>
            <button type="button" aria-label="Freeform" title="Freeform" aria-pressed={!!doc.free} onClick={() => (doc.free ? patch({ free: null, cells: pad(doc.cells, countCells(doc.tree)) }) : patch({ free: rects.map((r) => ({ x: r.x / doc.width, y: r.y / doc.height, w: r.w / doc.width, h: r.h / doc.height })) }))}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 4h9v7H3zM14.5 10.5l6.5 3-3.5 7.5-6.5-3z" />
              </svg>
            </button>
          </BesideUndo>
        </>
      }
      tray={<FilmStrip label="Photos in this collage" items={strip} selected={selected ?? undefined} onSelect={setSelected} onMove={reorder} onRemove={remove} />}
      panel={
        <>
          {current && selected !== null && (
            <PanelSection key={`cell-${current.id}`} title={`Photo ${selected + 1}`} open>
              {picture ? (
                <>
                  <Slider label="Zoom" value={Math.round(current.placed.zoom * 100)} min={100} max={400} step={1} unit="%" onChange={(value) => zoomTo(value / 100)} />
                  <Slider label="Move left or right" value={Math.round(current.placed.panX * 100)} min={-100} max={100} step={1} onChange={(value) => patchCell(selected, { placed: { ...current.placed, panX: value / 100 } }, "panx")} />
                  <Slider label="Move up or down" value={Math.round(current.placed.panY * 100)} min={-100} max={100} step={1} onChange={(value) => patchCell(selected, { placed: { ...current.placed, panY: value / 100 } }, "pany")} />
                  <div className="gd-row">
                    <button type="button" className="gd-mini" onClick={() => patchCell(selected, { placed: { ...current.placed, rotate: ((current.placed.rotate + 90) % 360) as Placement["rotate"] } })}>
                      Rotate
                    </button>
                    <button type="button" className="gd-mini" aria-pressed={current.placed.flip} onClick={() => patchCell(selected, { placed: { ...current.placed, flip: !current.placed.flip } })}>
                      Flip
                    </button>
                    <button type="button" className="gd-mini" onClick={() => patchCell(selected, { placed: PLACED })}>
                      Reset
                    </button>
                    <button type="button" className="gd-mini" onClick={() => patchCell(selected, { image: null, placed: PLACED })}>
                      Empty cell
                    </button>
                  </div>
                </>
              ) : (
                <p>This cell is empty.</p>
              )}
              <FileButton label={picture ? "Replace photo" : "Choose a photo"} accept={IMAGE_ACCEPT} onFiles={(files) => void add(files, selected)} />
              {doc.cellBorder > 0 && <ColorField label="Frame colour" value={current.border} onChange={(border) => patchCell(selected, { border }, "cellcolor")} />}
              {currentRect && doc.free && (
                <div className="gd-row">
                  <NumberField label="Left" value={currentRect.x} min={-doc.width} max={doc.width} unit="px" onChange={(value) => setRect("x", value)} />
                  <NumberField label="Top" value={currentRect.y} min={-doc.height} max={doc.height} unit="px" onChange={(value) => setRect("y", value)} />
                  <NumberField label="Width" value={currentRect.w} min={20} max={doc.width * 2} unit="px" onChange={(value) => setRect("w", value)} />
                  <NumberField label="Height" value={currentRect.h} min={20} max={doc.height * 2} unit="px" onChange={(value) => setRect("h", value)} />
                </div>
              )}
            </PanelSection>
          )}
          <PanelSection title="Layout" open>
            <div className="col-all">
              {COUNTS.filter((count) => allLayouts || count <= 3).map((count) => (
                <div key={count} role="group" aria-label={`Layouts for ${count} ${count === 1 ? "photo" : "photos"}`}>
                  <h4>
                    {count} {count === 1 ? "photo" : "photos"}
                  </h4>
                  <div className="gd-swatches">{TEMPLATES.filter((template) => template.count === count).map(templateButton)}</div>
                </div>
              ))}
              <button type="button" className="gd-mini" aria-expanded={allLayouts} onClick={() => setAllLayouts(!allLayouts)}>
                {allLayouts ? "Show less" : "Show more"}
              </button>
            </div>
            <Select
              label="Canvas size"
              value={sizeKnown ? size : "custom"}
              options={[...SIZES.map(([value, label]) => ({ value, label })), { value: "custom", label: "Custom" }]}
              onChange={(value) => {
                const [width, height] = value.split("x").map(Number);
                if (width && height) patch({ width, height });
              }}
            />
            <div className="gd-row">
              <NumberField label="Width" value={doc.width} min={100} max={8000} unit="px" onChange={(width) => patch({ width }, "width")} />
              <NumberField label="Height" value={doc.height} min={100} max={8000} unit="px" onChange={(height) => patch({ height }, "height")} />
            </div>
          </PanelSection>
          <PanelSection title="Spacing and corners" open>
            <Slider label="Gap" value={doc.gap} min={0} max={80} step={1} unit="px" onChange={(gap) => patch(doc.border === doc.gap ? { gap, border: gap } : { gap }, "gap")} />
            <Slider label="Outer border" value={doc.border} min={0} max={120} step={1} unit="px" onChange={(border) => patch({ border }, "border")} />
            <Slider label="Rounded corners" value={doc.radius} min={0} max={60} step={1} unit="px" onChange={(radius) => patch({ radius }, "radius")} />
            <Slider label="Shadow" value={doc.shadow} min={0} max={24} step={1} unit="px" onChange={(shadow) => patch({ shadow }, "shadow")} />
            <Slider label="Photo frame" value={doc.cellBorder} min={0} max={24} step={1} unit="px" hint="Pick a photo to set its frame colour." onChange={(cellBorder) => patch({ cellBorder }, "frame")} />
          </PanelSection>
          <PanelSection title="Background">
            <Segmented
              label="Background type"
              value={doc.bg.type}
              options={[
                { value: "solid", label: "Colour" },
                { value: "gradient", label: "Gradient" },
                { value: "blur", label: "Blurred photo" },
              ]}
              onChange={(type) => patch({ bg: { ...doc.bg, type } })}
            />
            {doc.bg.type !== "blur" && <ColorField label="Colour" value={doc.bg.color} onChange={(color) => patch({ bg: { ...doc.bg, color } }, "bg")} />}
            {doc.bg.type === "gradient" && (
              <>
                <ColorField label="Second colour" value={doc.bg.color2} onChange={(color2) => patch({ bg: { ...doc.bg, color2 } }, "bg2")} />
                <Slider label="Direction" value={doc.bg.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => patch({ bg: { ...doc.bg, angle } }, "angle")} />
              </>
            )}
          </PanelSection>
          <PanelSection title="Caption">
            <TextField label="Text" value={doc.caption.text} placeholder="Eid Mubarak" maxLength={80} onChange={(text) => patch({ caption: { ...doc.caption, text } }, "text")} />
            <Slider label="Text size" value={doc.caption.size} min={24} max={96} step={1} unit="px" onChange={(value) => patch({ caption: { ...doc.caption, size: value } }, "textsize")} />
            <Segmented
              label="Position"
              value={doc.caption.pos}
              options={[
                { value: "top", label: "Top" },
                { value: "bottom", label: "Bottom" },
              ]}
              onChange={(pos) => patch({ caption: { ...doc.caption, pos } })}
            />
            <ColorField label="Text colour" value={doc.caption.color} onChange={(color) => patch({ caption: { ...doc.caption, color } }, "textcolor")} />
          </PanelSection>
          <PanelSection title="Save the project">
            <label>
              <input type="checkbox" checked={embed} onChange={(event) => setEmbed(event.target.checked)} /> Include the photos in the file
            </label>
            <div className="gd-row">
              <button type="button" className="gd-mini" onClick={() => void saveProject()}>
                Save project
              </button>
              <FileButton label="Open project" accept=".json" onFiles={(files) => files[0] && void openProject(files[0])} />
            </div>
          </PanelSection>
          <ExportBar tool="collage" name={`collage-${size}`} formats={["jpg", "png", "webp"]} render={render} signature={`${JSON.stringify(doc)}${exportScale}`}>
            <Segmented
              label="Resolution"
              value={exportScale}
              options={[
                { value: 1, label: "1x" },
                { value: 2, label: "2x" },
              ]}
              onChange={setExportScale}
            />
            {scale < exportScale && (
              <p className="gd-warning">
                This browser cannot make a picture that large, so it will be saved at {Math.round(doc.width * scale)} x {Math.round(doc.height * scale)}.
              </p>
            )}
            {empty > 0 && <p className="gd-warning">{empty === 1 ? "1 cell is empty and will show the background." : `${empty} cells are empty and will show the background.`}</p>}
            {waiting > 0 && <p className="gd-warning">{waiting === 1 ? "1 photo does not fit this layout and will be left out." : `${waiting} photos do not fit this layout and will be left out.`}</p>}
          </ExportBar>
        </>
      }
    >
      <div ref={surface}>
        <Stage
          width={doc.width}
          height={doc.height}
          draw={draw}
          label={`Collage with ${doc.cells.filter((cell) => cell.image).length} photos`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          style={{ touchAction: selected === null ? "auto" : "none", cursor: "grab" }}
        >
          {rects.map((rect, i) => {
            const cell = doc.cells[i];
            if (cell?.image) return soft.includes(i) ? <span key={cell.id} className="gd-badge col-soft" style={{ left: percent(rect, doc).left, top: percent(rect, doc).top }}>Will look soft</span> : null;
            return <EmptyCell key={cell?.id ?? i} style={percent(rect, doc)} onFiles={(files) => void add(files, i)} />;
          })}
          {!doc.free && dividers.map((divider) => <DividerHandle key={`${divider.path.join(".")}/${divider.index}`} divider={divider} doc={doc} onStart={() => doc.tree} onMove={(from, d, fraction) => patch({ tree: moveDivider(from, d.path, d.index, fraction) }, "divider")} />)}
          {currentRect && <div className="col-ring" style={percent(currentRect, doc)} />}
          {drag?.kind === "photo" && drag.over !== null && rects[drag.over] && (
            <div className="col-ring" data-kind="drop" style={percent(rects[drag.over] as LayoutRect, doc)}>
              <span className="gd-badge">Swap</span>
            </div>
          )}
          {doc.free && currentRect && (
            <button
              type="button"
              className="col-handle"
              aria-label="Drag to resize this photo. Exact sizes are in the panel."
              style={{ left: `${((currentRect.x + currentRect.w) / doc.width) * 100}%`, top: `${((currentRect.y + currentRect.h) / doc.height) * 100}%` }}
              onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
              onPointerMove={resize}
            />
          )}
        </Stage>
      </div>
    </Desk>
  );
}

const thumbCache = new WeakMap<HTMLCanvasElement, string>();
function thumbOf(image: LoadedImage) {
  const known = thumbCache.get(image.source);
  if (known) return known;
  const url = thumbUrl(image.source);
  thumbCache.set(image.source, url);
  return url;
}

function EmptyCell({ style, onFiles }: { style: Record<string, string>; onFiles: (files: File[]) => void }) {
  return (
    <label className="col-empty" style={style}>
      Drop a photo
      <input type="file" accept={IMAGE_ACCEPT} multiple className="tk-sr-only" onChange={(event) => { onFiles([...(event.target.files ?? [])]); event.target.value = ""; }} />
    </label>
  );
}
