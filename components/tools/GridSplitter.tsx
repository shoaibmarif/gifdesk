"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { formatNumber, trackEvent } from "#shared/core";
import { Slider, Toggle } from "#shared/ui";
import { INSTAGRAM_POSTS, INSTAGRAM_PROFILE_GRID, type InstagramRatio } from "../../lib/data/platforms.ts";
import { context2d, IMAGE_ACCEPT, makeCanvas, roundedRect, type LoadedImage } from "../../lib/export/canvas.ts";
import { hasClearPixels, loadFullSize } from "../../lib/export/full-size.ts";
import { gridSize, gridTiles, thumbCrop, type GridSpec, type Tile } from "../../lib/layout/grid.ts";
import { coverFit, PLACED } from "../../lib/layout/layout.ts";
import { Desk, FileButton, PanelSection, Segmented, UndoButtons } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { sampleScene } from "../desk/samples.ts";
import { pointIn, Stage } from "../desk/Stage.tsx";
import { ZipExport } from "./ZipExport.tsx";

const TOOL = "instagram-grid-splitter";
const RATIOS = Object.keys(INSTAGRAM_POSTS) as InstagramRatio[];
const PROFILE_RATIO = INSTAGRAM_PROFILE_GRID.width / INSTAGRAM_PROFILE_GRID.height;

interface Settings {
  rows: number;
  ratio: InstagramRatio;
  mode: GridSpec["order"];
}
interface State extends Settings {
  image: LoadedImage;
  /** False while a sample is showing, so the first real photo replaces it. */
  own: boolean;
  seeThrough: boolean;
  slides: number;
  zoom: number;
  panX: number;
  panY: number;
  gutter: number;
  line: number;
}
type SafeArea = "off" | "profile" | "square";

const DEFAULTS: Settings = { rows: 1, ratio: "4:5", mode: "grid" };
const CROP = { zoom: 1, panX: 0, panY: 0 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const sample = (settings: Settings) =>
  settings.mode === "carousel" ? sampleScene("hills", 4320, 1350) : sampleScene("hills", 3240, 1350 * settings.rows);

const freshState = (settings: Settings): State => ({
  ...settings,
  ...CROP,
  image: sample(settings),
  own: false,
  seeThrough: false,
  slides: 4,
  gutter: 0,
  line: 0,
});

const specOf = ({ mode, rows, slides, ratio, gutter }: State): GridSpec => ({
  columns: mode === "grid" ? 3 : slides,
  rows: mode === "grid" ? rows : 1,
  tileW: INSTAGRAM_POSTS[ratio].width,
  tileH: INSTAGRAM_POSTS[ratio].height,
  gutter: mode === "grid" ? gutter : 0,
  order: mode,
});

function fitOf(state: State, spec: GridSpec) {
  const { width, height } = gridSize(spec);
  return coverFit(state.image.width, state.image.height, { w: width, h: height }, { ...PLACED, zoom: state.zoom, panX: state.panX, panY: state.panY });
}

/** Draws one finished tile with its top-left corner at 0, 0. */
function drawTile(c: CanvasRenderingContext2D, state: State, spec: GridSpec, tile: Tile) {
  const fit = fitOf(state, spec);
  c.save();
  c.beginPath();
  c.rect(0, 0, spec.tileW, spec.tileH);
  c.clip();
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, spec.tileW, spec.tileH);
  c.drawImage(state.image.source, fit.x - tile.x, fit.y - tile.y, fit.w, fit.h);
  if (tile.column < spec.columns - 1) c.fillRect(spec.tileW - state.line, 0, state.line, spec.tileH);
  if (tile.row < spec.rows - 1) c.fillRect(0, spec.tileH - state.line, spec.tileW, state.line);
  c.restore();
}

function renderTile(state: State, spec: GridSpec, tile: Tile) {
  const canvas = makeCanvas(spec.tileW, spec.tileH);
  drawTile(context2d(canvas), state, spec, tile);
  return canvas;
}

export default function GridSplitter() {
  const history = useUndoable<State>(() => freshState(DEFAULTS));
  const { value: state, set } = history;
  const [safe, setSafe] = useState<SafeArea>("off");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const job = useRef(0);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const patch = useCallback((change: Partial<State>, tag = "") => set((old) => ({ ...old, ...change }), tag), [set]);
  const spec = useMemo(() => specOf(state), [state]);
  const tiles = useMemo(() => gridTiles(spec), [spec]);
  const size = gridSize(spec);
  const fit = fitOf(state, spec);
  const grid = state.mode === "grid";
  const pad = Math.round(Math.min(size.width, size.height) * 0.1);
  const stage = { width: size.width + pad * 2, height: size.height + pad * 2 };

  const open = async ([file]: File[]) => {
    if (!file) return;
    const mine = ++job.current;
    setError("");
    setStatus(`Opening ${file.name}...`);
    try {
      const image = await loadFullSize(file);
      if (mine !== job.current) return;
      patch({ ...CROP, image, own: true, seeThrough: hasClearPixels(image) });
      setStatus(`Opened ${file.name}, ${image.originalWidth} by ${image.originalHeight} px.`);
    } catch (cause) {
      if (mine !== job.current) return;
      setStatus("");
      setError(messageOf(cause));
      trackEvent("tool_error", { tool: TOOL, error_code: "open" });
    }
  };

  const draw = useCallback(
    (c: CanvasRenderingContext2D) => {
      const { width, height } = gridSize(spec);
      const box = fitOf(state, spec);
      const unit = spec.tileW / 60;
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, width + pad * 2, height + pad * 2);
      c.drawImage(state.image.source, box.x + pad, box.y + pad, box.w, box.h);
      c.fillStyle = "rgb(20 16 24 / 62%)";
      c.beginPath();
      c.rect(0, 0, width + pad * 2, height + pad * 2);
      c.rect(pad, pad, width, height);
      c.fill("evenodd");
      for (const tile of tiles) {
        c.save();
        c.translate(pad + tile.x, pad + tile.y);
        if (state.line) drawTile(c, state, spec, tile);
        if (safe !== "off") {
          const keep = thumbCrop(spec.tileW, spec.tileH, safe === "profile" ? PROFILE_RATIO : 1);
          c.fillStyle = "rgb(255 79 121 / 45%)";
          c.beginPath();
          c.rect(0, 0, spec.tileW, spec.tileH);
          c.rect(keep.x, keep.y, keep.width, keep.height);
          c.fill("evenodd");
        }
        c.lineWidth = Math.min(width, height) / 200;
        c.strokeStyle = "#ffffff";
        c.strokeRect(0, 0, spec.tileW, spec.tileH);
        c.fillStyle = tile.post === 1 ? "#ff4f79" : "#20243a";
        roundedRect(c, { x: unit * 3, y: unit * 3, width: unit * 15, height: unit * 11 }, unit * 2);
        c.fill();
        c.fillStyle = tile.post === 1 ? "#2a0a14" : "#ffffff";
        c.font = `700 ${unit * 7.5}px system-ui, sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(tile.post).padStart(2, "0"), unit * 10.5, unit * 8.8);
        c.restore();
      }
    },
    [state, spec, tiles, safe, pad],
  );

  // Three thumbnails across a 360 px wide phone with 2 px gaps.
  const cellW = 356 / 3;
  const cellH = cellW / PROFILE_RATIO;
  const profileRows = grid ? spec.rows + 1 : 2;
  const profileHeight = 96 + profileRows * (cellH + 2);
  const drawProfile = useCallback(
    (c: CanvasRenderingContext2D) => {
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, 360, profileHeight);
      c.fillStyle = "#d9d3da";
      c.beginPath();
      c.arc(46, 46, 30, 0, Math.PI * 2);
      c.fill();
      c.fillRect(96, 28, 120, 12);
      c.fillRect(96, 50, 200, 10);
      const keep = thumbCrop(spec.tileW, spec.tileH, PROFILE_RATIO);
      const scale = cellW / keep.width;
      for (let i = 0; i < profileRows * 3; i++) {
        c.save();
        c.translate((i % 3) * (cellW + 2), 96 + Math.floor(i / 3) * (cellH + 2));
        c.beginPath();
        c.rect(0, 0, cellW, cellH);
        c.clip();
        const tile = grid ? tiles[tiles.length - 1 - i] : i ? undefined : tiles[0];
        if (tile) {
          c.scale(scale, scale);
          c.translate(-keep.x, -keep.y);
          drawTile(c, state, spec, tile);
        } else {
          c.fillStyle = "#ece8ed";
          c.fillRect(0, 0, cellW, cellH);
        }
        c.restore();
      }
    },
    [state, spec, tiles, grid, cellW, cellH, profileRows, profileHeight],
  );

  const items = tiles.map((tile) => ({
    name: tile.name,
    label: `${String(tile.post).padStart(2, "0")}${tile.post === 1 ? " post first" : ""}`,
    render: () => renderTile(state, spec, tile),
  }));
  const post = INSTAGRAM_POSTS[state.ratio];

  return (
    <Desk
      label="Instagram grid splitter"
      accept={IMAGE_ACCEPT}
      onFiles={open}
      status={status}
      error={error}
      toolbar={
        <>
          <FileButton label="Open image" accept={IMAGE_ACCEPT} onFiles={open} primary />
          <UndoButtons history={history} />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              job.current++;
              set(freshState(DEFAULTS));
              setSafe("off");
              setError("");
              setStatus("Everything is back to the start. Undo brings your picture back.");
            }}
          >
            Reset
          </button>
        </>
      }
      tray={
        <>
          {fit.scale > 1.02 && (
            <p className="gd-warning">
              This picture is being enlarged {fit.scale.toFixed(1)} times, so the tiles may look soft. For sharp tiles use one at least{" "}
              {formatNumber(size.width)} by {formatNumber(size.height)} px.
            </p>
          )}
          {!grid && state.image.height > state.image.width * 2 && (
            <p className="gd-warning">
              This picture is very tall and a carousel moves sideways, so most of it is cut off. To join tall pictures into one, use
              the <Link href="/image-stitcher/">Image Stitcher</Link>.
            </p>
          )}
          {state.seeThrough && <p className="gd-status">This picture has clear areas. They are filled with white in the tiles.</p>}
        </>
      }
      panel={
        <>
          <PanelSection title="Tiles" open>
            <Segmented
              label="Split into"
              value={state.mode}
              options={[
                { value: "grid", label: "Profile grid" },
                { value: "carousel", label: "Carousel" },
              ]}
              onChange={(mode) => patch({ mode })}
            />
            {grid ? (
              <Slider label="Rows of 3" value={state.rows} min={1} max={5} onChange={(rows) => patch({ rows }, "rows")} />
            ) : (
              <Slider label="Slides" value={state.slides} min={2} max={10} onChange={(slides) => patch({ slides }, "slides")} />
            )}
            <Segmented
              label="Tile shape"
              value={state.ratio}
              options={RATIOS.map((value) => ({ value, label: value }))}
              onChange={(ratio) => patch({ ratio })}
            />
            <p className="tk-muted">
              {tiles.length} tiles, {post.width} x {post.height} px each. Profiles show {INSTAGRAM_PROFILE_GRID.ratio} thumbnails
              (checked December 2026), so choose 3:4 when lines must meet on the grid.
            </p>
          </PanelSection>
          <PanelSection title="Crop" open>
            <Slider label="Zoom" value={Math.round(state.zoom * 100)} min={100} max={400} unit="%" onChange={(value) => patch({ zoom: value / 100 }, "zoom")} />
            <Slider label="Left and right" value={Math.round(-state.panX * 100)} min={-100} max={100} onChange={(value) => patch({ panX: -value / 100 }, "panX")} />
            <Slider label="Up and down" value={Math.round(-state.panY * 100)} min={-100} max={100} onChange={(value) => patch({ panY: -value / 100 }, "panY")} />
          </PanelSection>
          <PanelSection title="Profile preview" open>
            <Stage
              width={360}
              height={profileHeight}
              draw={drawProfile}
              label={grid ? "Your tiles on a profile page, above grey older posts" : "The first slide as one thumbnail on a profile page"}
            />
          </PanelSection>
          <ZipExport tool={TOOL} name={grid ? "instagram-grid" : "instagram-carousel"} items={items} formats={["jpg", "png"]} quality={92}>
            <p className="tk-muted">
              {grid ? "Post 01 first. It is the bottom right tile, and newer posts push it into place." : "Add the slides to one post in number order."}
            </p>
          </ZipExport>
          <PanelSection title="Advanced">
            {grid && (
              <Slider
                label="Gap correction"
                value={state.gutter}
                min={0}
                max={6}
                unit="px"
                hint="Drops a thin slice of the picture between tiles, as if it were hidden behind the gaps."
                onChange={(gutter) => patch({ gutter }, "gutter")}
              />
            )}
            <Toggle label="White line between tiles" checked={state.line > 0} onChange={(on) => patch({ line: on ? 2 : 0 })} />
            {state.line > 0 && <Slider label="Line width" value={state.line} min={1} max={3} unit="px" onChange={(line) => patch({ line }, "line")} />}
            <Segmented
              label="Show what a thumbnail cuts off"
              value={safe}
              options={[
                { value: "off", label: "Off" },
                { value: "profile", label: "3:4" },
                { value: "square", label: "1:1" },
              ]}
              onChange={setSafe}
            />
          </PanelSection>
        </>
      }
    >
      <Stage
        width={stage.width}
        height={stage.height}
        draw={draw}
        label={
          grid
            ? `Picture split into 3 columns and ${spec.rows} rows. Tile 1, bottom right, is posted first.`
            : `Picture split into ${spec.columns} slides from left to right.`
        }
        style={{ cursor: "grab", touchAction: fit.slackY > 1 ? "none" : "pan-y" }}
        onPointerDown={(event) => {
          if (event.button) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { ...pointIn(event, event.currentTarget, stage.width, stage.height), panX: state.panX, panY: state.panY };
        }}
        onPointerMove={(event) => {
          const from = drag.current;
          if (!from) return;
          const to = pointIn(event, event.currentTarget, stage.width, stage.height);
          patch(
            {
              panX: fit.slackX > 0.5 ? clamp(from.panX + (to.x - from.x) / fit.slackX, -1, 1) : from.panX,
              panY: fit.slackY > 0.5 ? clamp(from.panY + (to.y - from.y) / fit.slackY, -1, 1) : from.panY,
            },
            "drag",
          );
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
    </Desk>
  );
}
