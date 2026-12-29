"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { formatNumber, trackEvent } from "#shared/core";
import { Slider, Toggle } from "#shared/ui";
import { context2d, IMAGE_ACCEPT, makeCanvas, maxCanvasArea, type LoadedImage } from "../../lib/export/canvas.ts";
import { hasClearPixels, loadFullSize } from "../../lib/export/full-size.ts";
import { findOverlap, rowHashes, splitParts, stitchLayout, type Align, type Box, type Direction, type Match } from "../../lib/layout/stitch.ts";
import { ColorField, Desk, FileButton, NumberField, PanelSection, Segmented, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { FilmStrip, thumbUrl } from "../desk/FilmStrip.tsx";
import { moveItem, useUndoable } from "../desk/hooks.ts";
import { sampleScene } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";
import { ZipExport } from "./ZipExport.tsx";

const TOOL = "image-stitcher";
/** Longest side every current browser can still save. */
const MAX_LENGTH = 16_384;
const LINE = "#8a8590";

interface Settings {
  direction: Direction;
  match: Match;
  fixed: number;
  gap: number;
  gapColor: string;
  align: Align;
  background: string;
  divider: boolean;
  overlap: boolean;
}
interface Item {
  image: LoadedImage;
  modified: number;
  clear: boolean;
  /** Pixels of the source to leave out. */
  top: number;
  bottom: number;
}
interface State {
  items: Item[];
  /** False while samples are showing, so new files replace them. */
  own: boolean;
  settings: Settings;
}

const DEFAULTS: Settings = {
  direction: "vertical",
  match: "smallest",
  fixed: 1080,
  gap: 0,
  gapColor: "#ffffff",
  align: "center",
  background: "#ffffff",
  divider: false,
  overlap: false,
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const toItem = (image: LoadedImage): Item => ({ image, modified: 0, clear: false, top: 0, bottom: 0 });
const scenes = () => [sampleScene("hills"), sampleScene("sea"), sampleScene("tea")].map(toItem);

const hashes = new WeakMap<HTMLCanvasElement, Uint32Array>();
function hashesOf({ source }: LoadedImage) {
  let known = hashes.get(source);
  if (!known) {
    known = rowHashes(context2d(source).getImageData(0, 0, source.width, source.height).data, source.width);
    hashes.set(source, known);
  }
  return known;
}

/** Source rows of each picture that end up in the result, after trims and repeated rows. */
function pieces({ items, settings }: State) {
  const cuts = items.map(({ image, top, bottom }) => {
    const from = clamp(top, 0, image.height - 1);
    return { from, to: Math.max(from + 1, image.height - bottom) };
  });
  let joins = 0;
  let removed = 0;
  if (settings.overlap && settings.direction === "vertical") {
    const trimmed = items.map(({ image }, i) => hashesOf(image).subarray(cuts[i]?.from, cuts[i]?.to));
    for (let i = 1; i < items.length; i++) {
      const [a, b, cutA, cutB] = [trimmed[i - 1], trimmed[i], cuts[i - 1], cuts[i]];
      if (!a || !b || !cutA || !cutB || items[i - 1]?.image.width !== items[i]?.image.width) continue;
      const found = findOverlap(a, b);
      if (!found) continue;
      cutA.to -= found.cutA;
      cutB.from += found.cutB;
      joins++;
      removed += found.cutA + found.cutB;
    }
  }
  return { cuts, joins, removed };
}

function plan(state: State) {
  const { cuts, joins, removed } = pieces(state);
  const sizes = state.items.map(({ image }, i) => ({ w: image.width, h: (cuts[i]?.to ?? 1) - (cuts[i]?.from ?? 0) }));
  return { ...stitchLayout(sizes, state.settings), cuts, joins, removed };
}
type Plan = ReturnType<typeof plan>;

/** Colours fill only the gaps and side padding, so clear pixels inside a picture stay clear. */
function paint(c: CanvasRenderingContext2D, { items, settings }: State, { rects, bands, cuts }: Plan) {
  const vertical = settings.direction === "vertical";
  items.forEach(({ image }, i) => {
    const [rect, band, cut] = [rects[i], bands[i], cuts[i]];
    if (!rect || !band || !cut) return;
    c.fillStyle = settings.background;
    if (vertical) {
      c.fillRect(0, band.y, rect.x, band.h);
      c.fillRect(rect.x + rect.w, band.y, band.w - rect.x - rect.w, band.h);
    } else {
      c.fillRect(band.x, 0, band.w, rect.y);
      c.fillRect(band.x, rect.y + rect.h, band.w, band.h - rect.y - rect.h);
    }
    c.drawImage(image.source, 0, cut.from, image.width, cut.to - cut.from, rect.x, rect.y, rect.w, rect.h);
    if (!i) return;
    const { gap } = settings;
    c.fillStyle = settings.gapColor;
    if (vertical) c.fillRect(0, band.y - gap, band.w, gap);
    else c.fillRect(band.x - gap, 0, gap, band.h);
    if (settings.divider) {
      const at = (vertical ? band.y : band.x) - Math.ceil(gap / 2);
      c.fillStyle = LINE;
      if (vertical) c.fillRect(0, at, band.w, 1);
      else c.fillRect(at, 0, 1, band.h);
    }
  });
}

function renderPart(state: State, layout: Plan, { x, y, w, h }: Box) {
  const canvas = makeCanvas(w, h);
  const c = context2d(canvas);
  c.translate(-x, -y);
  paint(c, state, layout);
  return canvas;
}

export default function Stitcher() {
  const history = useUndoable<State>(() => ({ items: scenes(), own: false, settings: DEFAULTS }));
  const { value: state, set } = history;
  const { items, settings } = state;
  const [picked, setPicked] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const job = useRef(0);

  const layout = useMemo(() => plan(state), [state]);
  const { width, height, scales, joins, removed } = layout;
  const parts = useMemo(() => splitParts(width, height, settings.direction, maxCanvasArea(), MAX_LENGTH), [width, height, settings.direction]);
  const draw = useCallback((c: CanvasRenderingContext2D) => paint(c, state, layout), [state, layout]);

  const vertical = settings.direction === "vertical";
  const selected = clamp(picked, 0, Math.max(0, items.length - 1));
  const current = items[selected];
  const change = (next: Partial<Settings>, tag = "") => set((old) => ({ ...old, settings: { ...old.settings, ...next } }), tag);
  const setItems = (next: (items: Item[]) => Item[], tag = "") => set((old) => ({ ...old, items: next(old.items) }), tag);
  const trim = (next: Partial<Item>, tag: string) => setItems((old) => old.map((item, i) => (i === selected ? { ...item, ...next } : item)), tag);

  const open = async (files: File[]) => {
    if (!files.length) return;
    // Reset cancels a load; a second drop only adds to it.
    const mine = job.current;
    setError("");
    const added: Item[] = [];
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      setStatus(`Opening ${i + 1} of ${files.length}...`);
      try {
        const image = await loadFullSize(file);
        added.push({ ...toItem(image), modified: file.lastModified, clear: hasClearPixels(image) });
      } catch (cause) {
        failed.push(messageOf(cause));
      }
      if (mine !== job.current) return;
    }
    if (added.length) set((old) => ({ ...old, own: true, items: old.own ? [...old.items, ...added] : added }));
    setStatus(added.length ? `Added ${added.length} ${added.length === 1 ? "image" : "images"}.` : "");
    if (failed.length) {
      setError(failed.join(" "));
      trackEvent("tool_error", { tool: TOOL, error_code: "open" });
    }
  };

  const shrunk = items.filter((_, i) => (scales[i] ?? 1) < 0.5).length;
  const long = vertical ? height / width > 2.5 : width / height > 3.5;
  const stage = (
    <Stage
      width={width}
      height={height}
      draw={draw}
      maxHeight={long ? "99999px" : undefined}
      label={`${items.length} images joined ${vertical ? "top to bottom" : "side by side"}, ${width} by ${height} pixels`}
    />
  );

  return (
    <Desk
      label="Image stitcher"
      accept={IMAGE_ACCEPT}
      multiple
      onFiles={open}
      status={status}
      error={error}
      toolbar={
        <>
          <FileButton label="Add images" accept={IMAGE_ACCEPT} multiple onFiles={open} primary />
          <UndoButtons history={history} />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              job.current++;
              set({ items: scenes(), own: false, settings: DEFAULTS });
              setError("");
              setStatus("Everything is back to the start. Undo brings your images back.");
            }}
          >
            Reset
          </button>
        </>
      }
      tray={
        <>
          <FilmStrip
            label="Images in order"
            items={items.map(({ image }) => ({ id: image.id, thumb: thumbUrl(image.source), label: image.name }))}
            selected={selected}
            onSelect={setPicked}
            onMove={(from, to) => setItems((old) => moveItem(old, from, to))}
            onRemove={(index) => setItems((old) => old.filter((_, i) => i !== index))}
          />
          <div className="gd-button-row" role="group" aria-label="Sort images">
            <span className="tk-field-label">Sort by</span>
            <button
              type="button"
              className="gd-mini"
              onClick={() => setItems((old) => [...old].sort((a, b) => a.image.name.localeCompare(b.image.name, "en", { numeric: true })))}
            >
              Name
            </button>
            <button type="button" className="gd-mini" onClick={() => setItems((old) => [...old].sort((a, b) => a.modified - b.modified))}>
              Date changed
            </button>
          </div>
          {items.length > 0 && (
            <p className="gd-status">
              Result: {formatNumber(width)} x {formatNumber(height)} px.
              {settings.overlap &&
                vertical &&
                (joins
                  ? ` Removed ${formatNumber(removed)} rows at ${joins} ${joins === 1 ? "join" : "joins"}.`
                  : " No repeated rows found.")}
              {items.some((item) => item.clear) && " Clear areas stay clear in PNG and WebP. JPG fills them with the padding colour."}
            </p>
          )}
          {shrunk > 0 && (
            <p className="gd-warning">
              {shrunk} {shrunk === 1 ? "image is" : "images are"} being reduced to less than half size, so small text may be hard to
              read. Try matching the largest size, or remove the smallest image.
            </p>
          )}
        </>
      }
      panel={
        <>
          <PanelSection title="Layout" open>
            <Segmented
              label="Direction"
              value={settings.direction}
              options={[
                { value: "vertical", label: "Top to bottom" },
                { value: "horizontal", label: "Side by side" },
              ]}
              onChange={(direction) => change({ direction })}
            />
            <Segmented
              label={vertical ? "Match widths to" : "Match heights to"}
              value={settings.match}
              options={[
                { value: "smallest", label: "Smallest" },
                { value: "largest", label: "Largest" },
                { value: "fixed", label: "Fixed" },
                { value: "none", label: "Keep sizes" },
              ]}
              onChange={(match) => change({ match })}
            />
            {settings.match === "fixed" && (
              <NumberField
                label={vertical ? "Width" : "Height"}
                value={settings.fixed}
                min={200}
                max={6000}
                unit="px"
                onChange={(fixed) => change({ fixed: clamp(Math.round(fixed), 200, 6000) }, "fixed")}
              />
            )}
            <Slider label="Gap" value={settings.gap} min={0} max={60} unit="px" onChange={(gap) => change({ gap }, "gap")} />
            {settings.gap > 0 && <ColorField label="Gap colour" value={settings.gapColor} onChange={(gapColor) => change({ gapColor }, "gapColor")} />}
          </PanelSection>
          <PanelSection title="Trim" open>
            <Toggle
              label="Auto-trim repeated area"
              checked={settings.overlap}
              hint={vertical ? "For screenshots that overlap. Rows must match exactly." : "Works only from top to bottom."}
              onChange={(overlap) => change({ overlap })}
            />
            {current && (
              <>
                <p className="tk-muted">
                  Image {selected + 1}: {current.image.name}
                </p>
                <NumberField label="Cut from top" value={current.top} min={0} max={current.image.height - 1} unit="px" onChange={(top) => trim({ top }, "top")} />
                <NumberField label="Cut from bottom" value={current.bottom} min={0} max={current.image.height - 1} unit="px" onChange={(bottom) => trim({ bottom }, "bottom")} />
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  onClick={() => setItems((old) => old.map((item) => ({ ...item, top: current.top, bottom: current.bottom })))}
                >
                  Use this trim on all images
                </button>
              </>
            )}
          </PanelSection>
          {parts.length > 1 ? (
            <ZipExport
              tool={TOOL}
              name="stitched-image-parts"
              formats={["png", "jpg", "webp"]}
              matte={settings.background}
              items={parts.map((part, i) => ({
                name: `stitched-image-${String(i + 1).padStart(2, "0")}`,
                label: `Part ${i + 1}`,
                render: () => renderPart(state, layout, part),
              }))}
            >
              <p className="gd-warning">
                The result is too large for one image in this browser, so it is saved as {parts.length} equal parts.
              </p>
            </ZipExport>
          ) : (
            <ExportBar
              tool={TOOL}
              name="stitched-image"
              signature={state}
              matte={settings.background}
              disabled={!items.length}
              render={() => renderPart(state, layout, { x: 0, y: 0, w: width, h: height })}
            />
          )}
          <PanelSection title="Advanced">
            {settings.match === "none" && (
              <Segmented
                label="Align"
                value={settings.align}
                options={[
                  { value: "start", label: "Start" },
                  { value: "center", label: "Centre" },
                  { value: "end", label: "End" },
                ]}
                onChange={(align) => change({ align })}
              />
            )}
            <ColorField label="Padding colour" value={settings.background} onChange={(background) => change({ background }, "background")} />
            <Toggle label="Thin line between images" checked={settings.divider} onChange={(divider) => change({ divider })} />
          </PanelSection>
        </>
      }
    >
      {!items.length ? (
        <p className="tk-muted">Drop two or more images here, or use Add images.</p>
      ) : long ? (
        <div
          role="region"
          aria-label="Preview, scroll to see all of it"
          tabIndex={0}
          style={{ overflow: "auto", maxHeight: "68vh", maxWidth: "100%", margin: "auto" }}
        >
          <div style={{ width: vertical ? "min(360px, 100%)" : (280 * width) / height, margin: "auto" }}>{stage}</div>
        </div>
      ) : (
        stage
      )}
    </Desk>
  );
}
