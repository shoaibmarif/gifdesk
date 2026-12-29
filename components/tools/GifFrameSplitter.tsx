"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { downloadBlob, downloadText, formatBytes, formatNumber, replaceExtension, toCsv, trackEvent, zipBlobs } from "#shared/core";
import { ProgressBar, Slider, useDebounced } from "#shared/ui";
import { canvasToBlob, context2d, makeCanvas, safeScale, type ImageFormat } from "../../lib/export/canvas.ts";
import { CancelledError } from "../../lib/gif/client.ts";
import { openClip, type Clip, type FrameMode } from "../../lib/gif/clip.ts";
import { parseRange, spriteJson, spriteLayout } from "../../lib/gif/frames.ts";
import { ColorField, Desk, FileButton, PanelSection, Segmented, TextField } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { ImageLoader } from "../desk/ImageLoader.tsx";
import { duskGif } from "./gif-sample.ts";
import "./gif-tools.css";

const TOOL = "gif-frame-splitter";
const ACCEPT = ".gif,image/gif,.webp,image/webp";
const PAGE = 60;

interface Settings {
  format: ImageFormat;
  mode: FrameMode;
}
interface Thumbs {
  key: string;
  urls: string[];
}

const DEFAULTS: Settings = { format: "png", mode: "composite" };
const REST = { output: "frames" as "frames" | "sheet", columns: 6, scale: 100, matte: "#ffffff" };

const all = (count: number) => Array.from({ length: count }, (_, i) => i);
const pause = () => new Promise((resolve) => setTimeout(resolve));
const frameName = (index: number, format: ImageFormat) => `frame-${String(index + 1).padStart(3, "0")}.${format}`;
const scaled = (side: number, scale: number) => Math.max(1, Math.round(side * scale));

function check(width: number, height: number, what: string) {
  if (safeScale(width, height) < 1) {
    throw new Error(`${what} would be ${width} x ${height} px, which is too big for this browser. Lower the scale or pick fewer frames.`);
  }
}

async function drawSheet(clip: Clip, mode: FrameMode, picked: number[], columns: number, scale: number, smooth: boolean, signal: AbortSignal, onFrame?: (done: number) => void) {
  const layout = spriteLayout(picked.length, columns, scaled(clip.width, scale), scaled(clip.height, scale));
  check(layout.width, layout.height, "The sprite sheet");
  const canvas = makeCanvas(layout.width, layout.height);
  const context = context2d(canvas);
  context.imageSmoothingEnabled = smooth;
  let done = 0;
  await clip.walk(mode, new Set(picked), async (frame) => {
    if (signal.aborted) throw new CancelledError();
    const cell = layout.cells[done];
    if (cell) context.drawImage(frame, cell.x, cell.y, cell.w, cell.h);
    onFrame?.(++done);
    if (done % 8 === 0) await pause();
  });
  return { canvas, layout };
}

export default function GifFrameSplitter() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [rest, setRest] = useState(REST);
  const [clip, setClip] = useState<Clip | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [shown, setShown] = useState(PAGE);
  const [thumbs, setThumbs] = useState<Thumbs>({ key: "", urls: [] });
  const [sheet, setSheet] = useState({ key: "", url: "" });
  const [range, setRange] = useState("");
  const [job, setJob] = useState<{ value: number; label: string } | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sampleRound, setSampleRound] = useState(0);
  const run = useRef<AbortController | null>(null);
  const loads = useRef(0);

  const showClip = (next: Clip) => {
    run.current?.abort();
    setClip(next);
    setPicked(all(next.delays.length));
    setShown(PAGE);
    setRange("");
  };
  useEffect(() => {
    const mine = ++loads.current;
    duskGif()
      .then(openClip)
      .then((next) => mine === loads.current && showClip(next))
      .catch((cause) => mine === loads.current && setError(messageOf(cause)));
    return () => {
      loads.current++;
    };
  }, [sampleRound]);
  useEffect(() => () => run.current?.abort(), []);

  const mode: FrameMode = clip?.hasRaw ? settings.mode : "composite";
  const count = clip?.delays.length ?? 0;
  const visible = Math.min(shown, count);
  const thumbKey = clip ? `${clip.id}|${mode}` : "";
  const urls = thumbs.key === thumbKey ? thumbs.urls : [];

  // Only the frames on show get a picture, so a GIF with hundreds of frames opens quickly.
  useEffect(() => {
    if (!clip) return;
    let live = true;
    const small = makeCanvas(1, 1);
    const fit = Math.min(1, 168 / Math.max(clip.width, clip.height));
    small.width = scaled(clip.width, fit);
    small.height = scaled(clip.height, fit);
    const context = context2d(small);
    const made: string[] = [];
    clip
      .walk(mode, new Set(all(visible)), async (frame, index) => {
        if (!live) throw new CancelledError();
        context.clearRect(0, 0, small.width, small.height);
        context.drawImage(frame, 0, 0, small.width, small.height);
        made[index] = small.toDataURL();
        if (index % 12 === 11) {
          setThumbs({ key: thumbKey, urls: [...made] });
          await pause();
        }
      })
      .then(() => live && setThumbs({ key: thumbKey, urls: [...made] }))
      .catch((cause) => live && setError(messageOf(cause)));
    return () => {
      live = false;
    };
  }, [clip, mode, visible, thumbKey]);

  const columns = Math.min(rest.columns, Math.max(1, picked.length));
  const sheetKey = useDebounced(rest.output === "sheet" ? `${thumbKey}|${columns}|${picked.join()}` : "", 250);
  useEffect(() => {
    if (!sheetKey || !clip || !picked.length || sheetKey !== `${thumbKey}|${columns}|${picked.join()}`) return;
    const control = new AbortController();
    const fit = Math.min(1, 900 / (columns * clip.width), 900 / (Math.ceil(picked.length / columns) * clip.height));
    drawSheet(clip, mode, picked, columns, fit, true, control.signal)
      .then(({ canvas }) => !control.signal.aborted && setSheet({ key: sheetKey, url: canvas.toDataURL() }))
      .catch((cause) => !(cause instanceof CancelledError) && setError(messageOf(cause)));
    return () => control.abort();
  }, [sheetKey, clip, mode, picked, columns, thumbKey]);

  const open = async ([file]: File[]) => {
    if (!file) return;
    const load = ++loads.current;
    try {
      const next = await openClip(file);
      if (load !== loads.current) return;
      showClip(next);
      setError("");
      setStatus(`Opened ${next.name} with ${next.delays.length} frames.`);
    } catch (cause) {
      if (load !== loads.current) return;
      setError(messageOf(cause));
      trackEvent("tool_error", { tool: TOOL, error_code: "open" });
    }
  };

  const chooseRange = () => {
    try {
      const next = parseRange(range, count);
      if (!next.length) throw new Error("Type the frames you want first, for example 1-10, 15.");
      setPicked(next);
      setError("");
      setStatus(`${next.length} ${next.length === 1 ? "frame" : "frames"} selected.`);
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const start = async (label: string, work: (signal: AbortSignal, step: (done: number) => void) => Promise<string>) => {
    const control = new AbortController();
    run.current = control;
    setError("");
    setJob({ value: 0, label });
    try {
      setStatus(await work(control.signal, (done) => setJob({ value: done / picked.length, label })));
    } catch (cause) {
      if (cause instanceof CancelledError) setStatus("Stopped. Nothing was saved.");
      else {
        setError(messageOf(cause));
        trackEvent("tool_error", { tool: TOOL, error_code: "export" });
      }
    } finally {
      if (run.current === control) setJob(null);
    }
  };

  const base = clip ? replaceExtension(clip.name, "gif").replace(/\.gif$/, "") : "frames";
  const width = clip ? scaled(clip.width, rest.scale / 100) : 0;
  const height = clip ? scaled(clip.height, rest.scale / 100) : 0;

  const saveFrames = () =>
    start("Saving frames", async (signal, step) => {
      if (!clip) return "";
      check(width, height, "Each frame");
      const canvas = makeCanvas(width, height);
      const context = context2d(canvas);
      context.imageSmoothingEnabled = false;
      const files: { name: string; blob: Blob }[] = [];
      await clip.walk(mode, new Set(picked), async (frame, index) => {
        if (signal.aborted) throw new CancelledError();
        context.clearRect(0, 0, width, height);
        context.drawImage(frame, 0, 0, width, height);
        files.push({ name: frameName(index, settings.format), blob: await canvasToBlob(canvas, settings.format, 90, rest.matte) });
        step(files.length);
      });
      const [first] = files;
      const single = files.length === 1 && first;
      const out = single ? first : { name: `${base}-frames.zip`, blob: await zipBlobs(files, 0) };
      if (signal.aborted) throw new CancelledError();
      downloadBlob(out.blob, out.name);
      trackEvent("tool_download", { tool: TOOL, type: single ? "single" : "zip" });
      return `Saved ${out.name} (${formatBytes(out.blob.size)}).`;
    });

  const sheetName = `${base}-sheet.png`;
  const saveSheet = () =>
    start("Drawing the sprite sheet", async (signal, step) => {
      if (!clip) return "";
      const { canvas } = await drawSheet(clip, mode, picked, columns, rest.scale / 100, false, signal, step);
      const blob = await canvasToBlob(canvas, "png");
      if (signal.aborted) throw new CancelledError();
      downloadBlob(blob, sheetName);
      trackEvent("tool_download", { tool: TOOL, type: "single" });
      return `Saved ${sheetName} (${canvas.width} x ${canvas.height} px, ${formatBytes(blob.size)}).`;
    });
  const saveJson = () => {
    const delays = picked.map((i) => clip?.delays[i] ?? 0);
    const data = spriteJson(sheetName, spriteLayout(picked.length, columns, width, height), picked, delays);
    downloadText(JSON.stringify(data, null, 2), `${base}-sheet.json`, "application/json");
    trackEvent("tool_download", { tool: TOOL, type: "single" });
  };
  const saveCsv = () => {
    let at = 0;
    const starts = (clip?.delays ?? []).map((ms) => (at += ms) - ms);
    const rows = picked.map((i) => [i + 1, starts[i] ?? 0, clip?.delays[i] ?? 0]);
    downloadText(toCsv([["frame", "start_ms", "delay_ms"], ...rows]), `${base}-delays.csv`, "text/csv");
    trackEvent("tool_download", { tool: TOOL, type: "single" });
  };

  const toggle = (index: number) =>
    setPicked((old) => (old.includes(index) ? old.filter((i) => i !== index) : [...old, index].sort((a, b) => a - b)));
  const isSheet = rest.output === "sheet";
  const layout = spriteLayout(picked.length, columns, width, height);

  return (
    <Desk
      label="GIF frame splitter"
      accept={ACCEPT}
      onFiles={open}
      status={status}
      error={error}
      toolbar={
        <>
          <FileButton label="Open a GIF" accept={ACCEPT} onFiles={open} primary />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              setSettings(DEFAULTS);
              setRest(REST);
              setError("");
              setSampleRound((n) => n + 1);
              setStatus("Everything is back to the start.");
            }}
          >
            Reset
          </button>
        </>
      }
      tray={
        <>
          {clip?.truncated && <p className="gd-warning">This file is cut short. We show every frame up to the last complete one.</p>}
          {clip && !clip.hasRaw && <p className="gd-warning">WebP files are always shown as full frames. Raw parts exist only for GIF files.</p>}
          {count === 1 && <p className="gd-warning">This file has one frame, so there is nothing to split. You can still save it as a picture.</p>}
        </>
      }
      panel={
        <>
          <div className="gd-export">
            <p>
              <strong>
                {picked.length} of {count} frames
              </strong>{" "}
              {isSheet ? `on a sheet of ${layout.width} x ${layout.height} px` : `at ${width} x ${height} px`}
            </p>
            {job && <ProgressBar value={job.value * 100} label={job.label} onCancel={() => run.current?.abort()} />}
            <div className="tk-actions">
              <button type="button" className="tk-btn" disabled={!picked.length || job !== null} onClick={isSheet ? saveSheet : saveFrames}>
                {isSheet
                  ? "Download sprite sheet (PNG)"
                  : picked.length === 1
                    ? `Download frame (${settings.format.toUpperCase()})`
                    : `Download ${picked.length === count ? "all" : picked.length} frames (ZIP)`}
              </button>
              {isSheet && (
                <button type="button" className="tk-btn tk-btn-ghost" disabled={!picked.length} onClick={saveJson}>
                  Frame data (JSON)
                </button>
              )}
              <button type="button" className="tk-btn tk-btn-ghost" disabled={!picked.length} onClick={saveCsv}>
                Frame delays (CSV)
              </button>
            </div>
          </div>
          <PanelSection title="Select frames" open>
            <div className="tk-actions">
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setPicked(all(count))}>
                All
              </button>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setPicked([])}>
                None
              </button>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setPicked(all(count).filter((i) => i % 2 === 0))}>
                Every 2nd
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                chooseRange();
              }}
            >
              <TextField label="Frames or ranges" value={range} onChange={setRange} placeholder="1-10, 15" />
              <button type="submit" className="tk-btn tk-btn-ghost tk-btn-sm">
                Select these
              </button>
            </form>
          </PanelSection>
          <PanelSection title="Output" open>
            <Segmented
              label="Save as"
              value={rest.output}
              options={[
                { value: "frames", label: "Separate frames" },
                { value: "sheet", label: "Sprite sheet" },
              ]}
              onChange={(output) => setRest({ ...rest, output })}
            />
            {isSheet ? (
              <Slider label="Columns" value={rest.columns} min={1} max={20} onChange={(value) => setRest({ ...rest, columns: value })} />
            ) : (
              <Segmented
                label="Picture type"
                value={settings.format}
                options={[
                  { value: "png", label: "PNG" },
                  { value: "jpg", label: "JPG" },
                  { value: "webp", label: "WebP" },
                ]}
                onChange={(format) => setSettings({ ...settings, format })}
              />
            )}
            {!isSheet && settings.format === "jpg" && (
              <ColorField label="Colour behind clear areas" value={rest.matte} onChange={(matte) => setRest({ ...rest, matte })} />
            )}
            {clip?.hasRaw && (
              <Segmented
                label="Frame content"
                value={settings.mode}
                options={[
                  { value: "composite", label: "Full frames" },
                  { value: "raw", label: "Raw parts" },
                ]}
                onChange={(value) => setSettings({ ...settings, mode: value })}
              />
            )}
            <p className="tk-muted">
              {mode === "raw" ? "Raw parts show only the pixels stored for each frame. Useful for checking how a GIF was built." : "Full frames look exactly as they play."}
            </p>
            <Slider
              label="Scale"
              value={rest.scale}
              min={25}
              max={400}
              step={25}
              unit="%"
              hint="Pixels stay sharp and square, which suits pixel art."
              onChange={(scale) => setRest({ ...rest, scale })}
            />
            <p className="tk-muted">
              Want to change the frames and save a GIF again? Use the <Link href="/gif-maker-and-editor/">GIF maker and editor</Link>.
            </p>
          </PanelSection>
        </>
      }
    >
      {clip ? (
        <div className="gt-players">
          {isSheet && picked.length > 0 && (
            <div className="gt-pair">
              <figure>
                {/* A data URL made on this page, so the image optimiser has nothing to do. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {sheet.url && <img className="gt-picture gd-checker" src={sheet.url} alt={`Sprite sheet preview with ${picked.length} frames`} />}
                <figcaption>
                  {layout.cols} columns, {layout.rows} rows, each cell {width} x {height} px
                </figcaption>
              </figure>
            </div>
          )}
          <ul className="gt-frames" aria-label="Frames">
            {all(visible).map((i) => (
              <li key={i}>
                <button type="button" aria-pressed={picked.includes(i)} onClick={() => toggle(i)}>
                  {urls[i] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="gd-checker" src={urls[i]} alt="" />
                  ) : (
                    <span className="gt-blank" />
                  )}
                  Frame {i + 1}
                  <small>{formatNumber((clip.delays[i] ?? 0) / 1000, 2)} s</small>
                </button>
              </li>
            ))}
            {visible < count && (
              <li className="gt-more">
                <button type="button" onClick={() => setShown(shown + PAGE)}>
                  Show {Math.min(PAGE, count - visible)} more of {count} frames
                </button>
              </li>
            )}
          </ul>
        </div>
      ) : (
        <ImageLoader label="Drawing a sample GIF" />
      )}
    </Desk>
  );
}
