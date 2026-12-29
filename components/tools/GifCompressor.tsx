"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { downloadBlob, formatBytes, formatNumber, replaceExtension, trackEvent, zipBlobs } from "#shared/core";
import { DataTable, ProgressBar, Results, Slider, Toggle, useDebounced } from "#shared/ui";
import { CancelledError, compressInWorker } from "../../lib/gif/client.ts";
import { readGif, type GifDoc } from "../../lib/gif/clip.ts";
import { LEVELS, type CompressOptions } from "../../lib/gif/compress.ts";
import { decodeGif, type Gif } from "../../lib/gif/decode.ts";
import { delaysMs, editBlocks } from "../../lib/gif/frames.ts";
import { Desk, FileButton, NumberField, PanelSection, Segmented } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { ImageLoader } from "../desk/ImageLoader.tsx";
import { duskGif } from "./gif-sample.ts";
import { GifPlayers } from "./GifPlayers.tsx";

const TOOL = "gif-compressor";
const ACCEPT = ".gif,image/gif";

type Level = keyof typeof LEVELS | "custom";
interface Settings {
  level: Level;
  colors: number;
  scale: number;
  keepEvery: number;
  lossy: number;
  dither: CompressOptions["dither"];
  /** 0 means no target. */
  target: number;
  unit: "KB" | "MB";
}
/** Choices that belong to the open files. */
interface Cut {
  trimStart: number;
  trimEnd: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  keepLoop: boolean;
  keepComments: boolean;
}
interface Packed {
  bytes: Uint8Array<ArrayBuffer>;
  gif: Gif;
  /** The new file was not smaller, so these are the original bytes. */
  kept: boolean;
  metTarget: boolean;
  used: string;
}
interface Outcome {
  key: string;
  docId: string;
  packed?: Packed;
  startMs: number;
  error?: string;
}

const DEFAULTS: Settings = { level: "balanced", ...LEVELS.balanced, target: 0, unit: "MB" };
const NO_CUT: Cut = { trimStart: 0, trimEnd: 0, left: 0, right: 0, top: 0, bottom: 0, keepLoop: true, keepComments: false };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const optionsOf = (s: Settings, cut: Cut): CompressOptions => ({
  colors: s.colors,
  scale: s.scale,
  keepEvery: s.keepEvery,
  lossy: s.lossy,
  dither: s.dither,
  trimStart: cut.trimStart,
  trimEnd: cut.trimEnd,
  crop:
    cut.left || cut.right || cut.top || cut.bottom
      ? { x: cut.left / 100, y: cut.top / 100, w: 1 - (cut.left + cut.right) / 100, h: 1 - (cut.top + cut.bottom) / 100 }
      : null,
  targetBytes: Math.round(s.target * (s.unit === "MB" ? 1024 * 1024 : 1024)),
});

async function pack(
  doc: GifDoc,
  options: CompressOptions,
  cut: Cut,
  onProgress: (fraction: number, label: string) => void,
  signal: AbortSignal,
): Promise<Packed> {
  const made = await compressInWorker(doc.bytes, options, onProgress, signal);
  const bytes = editBlocks(made.bytes, cut.keepComments ? doc.gif.comments : [], cut.keepLoop);
  // A crop, a trim or a changed loop was asked for, so the original is no longer the same picture.
  const edited = options.crop || cut.trimStart || cut.trimEnd || !cut.keepLoop;
  if (bytes.length >= doc.bytes.length && !edited) {
    const fits = !options.targetBytes || doc.bytes.length <= options.targetBytes;
    return { bytes: doc.bytes, gif: doc.gif, kept: true, metTarget: fits, used: "Original file, unchanged" };
  }
  return {
    bytes,
    gif: decodeGif(bytes),
    kept: false,
    metTarget: !options.targetBytes || bytes.length <= options.targetBytes,
    used: `${made.width} x ${made.height} px, ${made.colors} colours, ${made.frames} ${made.frames === 1 ? "frame" : "frames"}`,
  };
}

const savedShare = (before: number, after: number) => Math.round((1 - after / before) * 1000) / 10;
const seconds = (gif: Gif) => `${formatNumber(delaysMs(gif).reduce((sum, ms) => sum + ms, 0) / 1000, 2)} s`;

export default function GifCompressor() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [cut, setCut] = useState(NO_CUT);
  const [docs, setDocs] = useState<GifDoc[]>([]);
  const [own, setOwn] = useState(false);
  const [activeId, setActiveId] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [progress, setProgress] = useState({ value: 0, label: "Compressing" });
  const [attempt, setAttempt] = useState(0);
  const [batch, setBatch] = useState<{ value: number; label: string } | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sampleRound, setSampleRound] = useState(0);
  const run = useRef<AbortController | null>(null);
  const batchRun = useRef<AbortController | null>(null);

  useEffect(() => {
    let live = true;
    duskGif()
      .then(readGif)
      .then((doc) => live && setDocs((old) => (old.length ? old : [doc])))
      .catch((cause) => live && setError(messageOf(cause)));
    return () => {
      live = false;
    };
  }, [sampleRound]);
  useEffect(() => () => batchRun.current?.abort(), []);

  const doc = docs.find((item) => item.id === activeId) ?? docs[0];
  const wanted = useMemo(() => ({ settings, cut }), [settings, cut]);
  const steady = useDebounced(wanted, 350);
  const key = doc ? `${doc.id}|${attempt}|${JSON.stringify(steady)}` : "";

  useEffect(() => {
    if (!doc) return;
    const control = new AbortController();
    run.current = control;
    const startMs = delaysMs(doc.gif)
      .slice(0, steady.cut.trimStart)
      .reduce((sum, ms) => sum + ms, 0);
    const done = (part: Pick<Outcome, "packed" | "error">) => setOutcome({ key, docId: doc.id, startMs, ...part });
    pack(doc, optionsOf(steady.settings, steady.cut), steady.cut, (value, label) => setProgress({ value, label }), control.signal)
      .then((packed) => !control.signal.aborted && done({ packed }))
      .catch((cause) => {
        if (cause instanceof CancelledError) {
          if (run.current === control) done({ error: "Stopped. Change a setting or press Compress again." });
          return;
        }
        done({ error: messageOf(cause) });
        trackEvent("tool_error", { tool: TOOL, error_code: "compress" });
      });
    return () => {
      if (run.current === control) run.current = null;
      control.abort();
    };
  }, [doc, steady, key]);

  const mine = outcome && outcome.docId === doc?.id ? outcome : null;
  const packed = mine?.packed;
  const busy = Boolean(doc) && (mine?.key !== key || steady !== wanted);
  const items = useMemo(() => {
    if (!doc) return [];
    const list = [{ label: "Original", note: formatBytes(doc.bytes.length), gif: doc.gif, startMs: 0 }];
    if (packed) list.push({ label: "Compressed", note: formatBytes(packed.bytes.length), gif: packed.gif, startMs: packed.kept ? 0 : (mine?.startMs ?? 0) });
    return list;
  }, [doc, packed, mine?.startMs]);

  const change = (part: Partial<Settings>) => setSettings((old) => ({ ...old, level: "custom", ...part }));
  const setLevel = (level: Level) => setSettings((old) => ({ ...old, ...(level === "custom" ? {} : LEVELS[level]), level }));
  const trim = (part: Partial<Cut>) => setCut((old) => ({ ...old, ...part }));

  const open = async (files: File[]) => {
    const results = await Promise.allSettled(files.map(readGif));
    const good = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    const bad = results.flatMap((result) => (result.status === "rejected" ? [messageOf(result.reason)] : []));
    setError(bad.join(" "));
    if (bad.length) trackEvent("tool_error", { tool: TOOL, error_code: "open" });
    if (!good[0]) return;
    // shortcut: every open GIF stays in memory, move batch files to on-demand reading if people add hundreds.
    setDocs((old) => [...(own ? old : []), ...good]);
    setOwn(true);
    setActiveId(good[0].id);
    setCut(NO_CUT);
    setRows([]);
    setStatus(good.length === 1 ? `Opened ${good[0].name}.` : `Opened ${good.length} GIFs. The same settings are used for all of them.`);
  };

  const nameOf = (item: GifDoc) => replaceExtension(item.name, "gif").replace(/\.gif$/, "-small.gif");
  const saveAll = async () => {
    const control = new AbortController();
    batchRun.current = control;
    setError("");
    setBatch({ value: 0, label: "Starting" });
    try {
      const files: { name: string; blob: Blob }[] = [];
      const table: string[][] = [];
      for (const [i, item] of docs.entries()) {
        const made = await pack(
          item,
          optionsOf(settings, cut),
          cut,
          (value) => setBatch({ value: (i + value) / docs.length, label: `Compressing ${i + 1} of ${docs.length}: ${item.name}` }),
          control.signal,
        );
        files.push({ name: nameOf(item), blob: new Blob([made.bytes], { type: "image/gif" }) });
        table.push([
          item.name,
          formatBytes(item.bytes.length),
          formatBytes(made.bytes.length),
          made.kept ? "Original kept" : `${savedShare(item.bytes.length, made.bytes.length)}%`,
          made.metTarget ? "" : "Over the target size",
        ]);
      }
      downloadBlob(await zipBlobs(files, 0), "compressed-gifs.zip");
      trackEvent("tool_download", { tool: TOOL, type: "zip" });
      setRows(table);
      setStatus(`Saved compressed-gifs.zip with ${files.length} GIFs.`);
    } catch (cause) {
      if (cause instanceof CancelledError) setStatus("Stopped. No ZIP was saved.");
      else {
        setError(messageOf(cause));
        trackEvent("tool_error", { tool: TOOL, error_code: "batch" });
      }
    } finally {
      setBatch(null);
    }
  };

  const reset = () => {
    batchRun.current?.abort();
    setSettings(DEFAULTS);
    setCut(NO_CUT);
    setDocs([]);
    setOwn(false);
    setActiveId("");
    setRows([]);
    setError("");
    setSampleRound((n) => n + 1);
    setStatus("Everything is back to the start.");
  };

  const before = doc?.bytes.length ?? 0;
  const after = packed?.bytes.length ?? 0;
  const croppedWidth = doc ? Math.max(1, Math.round((doc.gif.width * (100 - cut.left - cut.right)) / 100)) : 1;
  const frameCount = doc?.gif.frames.length ?? 1;

  return (
    <Desk
      label="GIF compressor"
      accept={ACCEPT}
      multiple
      onFiles={open}
      status={status}
      error={error || (busy ? "" : mine?.error)}
      toolbar={
        <>
          <FileButton label="Open GIFs" accept={ACCEPT} multiple onFiles={open} primary />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      tray={
        <>
          {docs.length > 1 && (
            <div className="gd-button-row" role="group" aria-label="Open GIFs">
              <span className="tk-field-label">Show</span>
              {docs.map((item) => (
                <button key={item.id} type="button" className="gd-mini" aria-pressed={item === doc} onClick={() => setActiveId(item.id)}>
                  {item.name}
                </button>
              ))}
              {doc && (
                <button type="button" className="gd-mini" disabled={batch !== null} onClick={() => setDocs(docs.filter((item) => item !== doc))}>
                  Remove {doc.name}
                </button>
              )}
            </div>
          )}
          {doc?.gif.truncated && (
            <p className="gd-warning">This file is cut short. We used every frame up to the last complete one.</p>
          )}
          {frameCount === 1 && doc && (
            <p className="gd-warning">This GIF has one frame, so it does not move. A PNG is often smaller and keeps all colours.</p>
          )}
          {!busy && packed?.kept && (
            <p className="gd-warning">These settings did not make the file smaller, so the original is kept. Try fewer colours or a smaller size.</p>
          )}
          {!busy && packed && !packed.kept && after >= before && (
            <p className="gd-warning">The edited file is not smaller than the original. Try fewer colours or a smaller size.</p>
          )}
          {!busy && packed && !packed.metTarget && (
            <p className="gd-warning">
              The target of {settings.target} {settings.unit} could not be reached. The best result is {formatBytes(after)}. Drop frames, crop or
              trim the GIF, or <Link href="/gif-to-video/">make it a video</Link>.
            </p>
          )}
          {rows.length > 0 && <DataTable columns={["File", "Before", "After", "Saved", "Note"]} rows={rows} caption="Files in the last ZIP" />}
        </>
      }
      panel={
        <>
          <div className="gd-export">
            <Results
              items={[
                {
                  label: "Original",
                  value: doc ? formatBytes(before) : "...",
                  hint: doc ? `${doc.gif.width} x ${doc.gif.height} px, ${frameCount} ${frameCount === 1 ? "frame" : "frames"}, ${seconds(doc.gif)}` : undefined,
                },
                {
                  label: "New size",
                  value: packed && !busy ? formatBytes(after) : "...",
                  hint: packed && !busy ? packed.used : undefined,
                  main: true,
                },
                { label: "Saved", value: packed && !busy ? `${formatNumber(savedShare(before, after), 1)}%` : "..." },
              ]}
            />
            {busy && steady === wanted && <ProgressBar value={progress.value * 100} label={progress.label} onCancel={() => run.current?.abort()} />}
            {!busy && mine?.error && (
              <button type="button" className="tk-btn tk-btn-ghost" onClick={() => setAttempt((n) => n + 1)}>
                Compress again
              </button>
            )}
            <div className="tk-actions">
              <button
                type="button"
                className="tk-btn"
                disabled={!packed || busy}
                onClick={() => {
                  if (!packed || !doc) return;
                  downloadBlob(new Blob([packed.bytes], { type: "image/gif" }), nameOf(doc));
                  trackEvent("tool_download", { tool: TOOL, type: "single" });
                  setStatus(`Saved ${nameOf(doc)} (${formatBytes(after)}).`);
                }}
              >
                Download GIF
              </button>
              {docs.length > 1 && (
                <button type="button" className="tk-btn tk-btn-ghost" disabled={batch !== null} onClick={saveAll}>
                  Download all {docs.length} (ZIP)
                </button>
              )}
            </div>
            {batch && <ProgressBar value={batch.value * 100} label={batch.label} onCancel={() => batchRun.current?.abort()} />}
          </div>
          <PanelSection title="Compression" open>
            <Segmented
              label="Level"
              value={settings.level}
              options={[
                { value: "light", label: "Light" },
                { value: "balanced", label: "Balanced" },
                { value: "strong", label: "Strong" },
                { value: "custom", label: "Custom" },
              ]}
              onChange={setLevel}
            />
            <Slider label="Colours" value={settings.colors} min={2} max={256} onChange={(colors) => change({ colors })} />
            <Slider label="Size" value={Math.round(settings.scale * 100)} min={25} max={100} unit="%" onChange={(value) => change({ scale: value / 100 })} />
            <NumberField
              label="Or width"
              value={Math.round(croppedWidth * settings.scale)}
              min={Math.ceil(croppedWidth / 4)}
              max={croppedWidth}
              unit="px"
              onChange={(width) => change({ scale: clamp(width / croppedWidth, 0.25, 1) })}
            />
            <Segmented
              label="Keep frames"
              value={settings.keepEvery}
              options={[
                { value: 1, label: "Every" },
                { value: 2, label: "Every 2nd" },
                { value: 3, label: "Every 3rd" },
              ]}
              onChange={(keepEvery) => change({ keepEvery })}
            />
            <Slider
              label="Lossy"
              value={settings.lossy}
              min={0}
              max={100}
              hint="Swaps some pixels for near matches so the file packs tighter. High values look rough."
              onChange={(lossy) => change({ lossy })}
            />
            <Toggle
              label="Dither"
              checked={settings.dither === "floyd"}
              hint="Fine dots hide colour steps but make the file bigger."
              onChange={(on) => change({ dither: on ? "floyd" : "none" })}
            />
          </PanelSection>
          <PanelSection title="Target size" open>
            <Toggle
              label="Aim for a file size"
              checked={settings.target > 0}
              onChange={(on) => setSettings((old) => ({ ...old, target: on ? 2 : 0, unit: "MB" }))}
            />
            {settings.target > 0 && (
              <div className="gd-row">
                <NumberField label="Target" value={settings.target} min={0.1} max={1000} step={0.1} onChange={(target) => setSettings((old) => ({ ...old, target }))} />
                <Segmented
                  label="Unit"
                  value={settings.unit}
                  options={[
                    { value: "KB", label: "KB" },
                    { value: "MB", label: "MB" },
                  ]}
                  onChange={(unit) => setSettings((old) => ({ ...old, unit }))}
                />
              </div>
            )}
          </PanelSection>
          <PanelSection title="Advanced">
            <div className="gd-row">
              <NumberField
                label="Cut frames from start"
                value={cut.trimStart}
                min={0}
                max={Math.max(0, frameCount - 1 - cut.trimEnd)}
                onChange={(trimStart) => trim({ trimStart })}
              />
              <NumberField
                label="Cut frames from end"
                value={cut.trimEnd}
                min={0}
                max={Math.max(0, frameCount - 1 - cut.trimStart)}
                onChange={(trimEnd) => trim({ trimEnd })}
              />
            </div>
            <Slider label="Crop left" value={cut.left} min={0} max={45} unit="%" onChange={(left) => trim({ left })} />
            <Slider label="Crop right" value={cut.right} min={0} max={45} unit="%" onChange={(right) => trim({ right })} />
            <Slider label="Crop top" value={cut.top} min={0} max={45} unit="%" onChange={(top) => trim({ top })} />
            <Slider label="Crop bottom" value={cut.bottom} min={0} max={45} unit="%" onChange={(bottom) => trim({ bottom })} />
            <Toggle
              label="Keep the loop setting"
              checked={cut.keepLoop}
              hint="Off removes the application block that makes the GIF repeat, so it plays once."
              onChange={(keepLoop) => trim({ keepLoop })}
            />
            <Toggle
              label="Keep comments"
              checked={cut.keepComments}
              hint={doc?.gif.comments.length ? `This file has ${doc.gif.comments.length} hidden comment(s).` : "This file has no hidden comments."}
              onChange={(keepComments) => trim({ keepComments })}
            />
            <p className="tk-muted">
              A video is often far smaller. <Link href="/gif-to-video/">Convert the GIF to MP4 or WebM</Link>.
            </p>
          </PanelSection>
        </>
      }
    >
      {items.length ? <GifPlayers items={items} /> : <ImageLoader label="Drawing a sample GIF" />}
    </Desk>
  );
}
