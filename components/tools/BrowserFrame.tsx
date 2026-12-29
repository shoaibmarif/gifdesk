"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadBlob, formatBytes, trackEvent } from "#shared/core";
import { ProgressBar, Slider, Toggle } from "#shared/ui";
import { context2d, fromCanvas, IMAGE_ACCEPT, loadImage, loadImages, makeCanvas, safeScale, type LoadedImage } from "../../lib/export/canvas.ts";
import { CancelledError, openGifEncoder } from "../../lib/gif/client.ts";
import { chromeHeight, chromeUnit, drawCard, paintBackdrop, paintWithShadow, type Backdrop, type ShadowName, type WindowChrome } from "../../lib/mockup/draw.ts";
import { cardLayout, MAX_ADDRESS, MAX_ENLARGE, scrollAt } from "../../lib/mockup/geometry.ts";
import { autoBitrate, encodeVideo, evenSize } from "../../lib/video/encode.ts";
import { Desk, FileButton, NumberField, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { sampleScene, sampleScreenshot } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";
import { BackdropFields, PINK_TO_MINT, ShadowField } from "./BackdropFields.tsx";

const TOOL = "browser-frame";
const GIF_FPS = 12.5;

interface Settings extends Backdrop {
  style: WindowChrome["style"];
  tabs: boolean;
  address: string;
  radius: number;
  shadow: ShadowName;
  padding: number;
  width: number;
}
const DEFAULTS: Settings = {
  ...PINK_TO_MINT,
  style: "light",
  tabs: true,
  address: "example.com",
  radius: 12,
  shadow: "soft",
  padding: 64,
  width: 1600,
};

/** A long page made of the desktop sample and some drawn scenes, for trying the scrolling clip. */
function tallSample(): LoadedImage {
  const canvas = makeCanvas(1280, 3200);
  const context = context2d(canvas);
  [sampleScreenshot(1280, 800), sampleScene("sea", 1280, 800), sampleScene("tea", 1280, 800), sampleScene("city", 1280, 800)].forEach((part, i) =>
    context.drawImage(part.source, 0, i * 800),
  );
  return fromCanvas(canvas, "Sample page");
}

interface Clip {
  seconds: number;
  width: number;
  format: "gif" | "webm";
}

export default function BrowserFrame() {
  const [samples] = useState(() => ({ still: sampleScreenshot(), clip: tallSample() }));
  const [shot, setShot] = useState<LoadedImage | null>(null);
  const history = useUndoable<Settings & { title: string }>({ ...DEFAULTS, title: "Example page" });
  const [backdropPicture, setBackdropPicture] = useState<HTMLCanvasElement | null>(null);
  const [icon, setIcon] = useState<HTMLCanvasElement | null>(null);
  const [cropTop, setCropTop] = useState(0);
  const [mode, setMode] = useState<"still" | "clip">("still");
  const [clip, setClip] = useState<Clip>({ seconds: 5, width: 800, format: "gif" });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [exportScale, setExportScale] = useState(1);
  const [error, setError] = useState("");
  const loading = useRef(0);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const edit = history.value;
  const { title } = edit;
  const change = (part: Partial<typeof edit>, tag = "") => history.set((now) => ({ ...now, ...part }), tag);

  const picture = shot ?? samples[mode];
  const crop = Math.min(cropTop, Math.floor(picture.height / 2));
  const rest = picture.height - crop;
  const scene = useMemo(() => {
    const viewHeight = mode === "clip" ? Math.min(rest, picture.width * 0.625) : rest;
    const chrome: WindowChrome = { style: edit.style, tabs: edit.tabs, address: edit.address, title: edit.title, icon };
    const bar = chromeHeight(chrome) * chromeUnit(picture.width, viewHeight);
    const layout = cardLayout({ width: picture.width, height: viewHeight + bar }, { width: edit.width, height: null, padding: edit.padding, caption: 0 });
    const draw = (context: CanvasRenderingContext2D, at: number) => {
      paintBackdrop(context, edit, backdropPicture, layout.width, layout.height);
      const view = { top: crop + (rest - viewHeight) * scrollAt(at), height: viewHeight };
      paintWithShadow(context, edit.shadow, (layer) =>
        drawCard(layer, layout.card, { picture: picture.source, view, radius: edit.radius, border: false, chrome }),
      );
    };
    return { ...layout, scrolls: rest > viewHeight + 1, draw };
  }, [mode, rest, crop, picture, edit, icon, backdropPicture]);
  const at = mode === "clip" ? time : 0;
  const draw = useCallback((context: CanvasRenderingContext2D) => scene.draw(context, at), [scene, at]);

  const { seconds } = clip;
  useEffect(() => {
    if (!playing) return;
    const started = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      setTime((((now - started) / 1000) % seconds) / seconds);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, seconds]);

  const open = async (files: File[]) => {
    const turn = ++loading.current;
    setError("");
    const { images, errors } = await loadImages(files);
    if (turn !== loading.current) return;
    if (images[0]) {
      setShot(images[0]);
      setMessage("");
      setCropTop(0);
    }
    setError(errors.join(" "));
    if (errors.length) trackEvent("tool_error", { tool: TOOL, error_code: "open" });
  };
  const reset = () => {
    loading.current++;
    job.current?.abort();
    history.set({ ...DEFAULTS, title: "Example page" });
    setShot(null);
    setBackdropPicture(null);
    setIcon(null);
    setCropTop(0);
    setMode("still");
    setClip({ seconds: 5, width: 800, format: "gif" });
    setPlaying(false);
    setTime(0);
    setExportScale(1);
    setMessage("");
    setError("");
  };

  const paint = (canvas: HTMLCanvasElement, moment: number, matte: boolean) => {
    const context = context2d(canvas);
    context.resetTransform();
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (matte) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.scale(canvas.width / scene.width, canvas.height / scene.height);
    scene.draw(context, moment);
    return canvas;
  };
  const scale = exportScale * safeScale(scene.width * exportScale, scene.height * exportScale);
  const render = () => paint(makeCanvas(scene.width * scale, scene.height * scale), 0, false);

  const makeClip = async () => {
    const control = new AbortController();
    job.current = control;
    const { signal } = control;
    setPlaying(false);
    setProgress(0);
    setMessage("");
    setError("");
    let encoder: Awaited<ReturnType<typeof openGifEncoder>> | null = null;
    try {
      const width = evenSize(Math.min(clip.width, scene.width));
      const height = evenSize((width * scene.height) / scene.width);
      const canvas = makeCanvas(width, height);
      let blob: Blob;
      let extension: string;
      let note = "";
      if (clip.format === "gif") {
        encoder = await openGifEncoder({ width, height }, signal);
        const frames = Math.round(clip.seconds * GIF_FPS);
        for (let i = 0; i < frames; i++) {
          paint(canvas, i / (frames - 1), true);
          await encoder.addFrame(context2d(canvas).getImageData(0, 0, width, height).data, 100 / GIF_FPS);
          setProgress((i + 1) / frames);
        }
        blob = await encoder.finish();
        extension = "gif";
      } else {
        const started = performance.now();
        // Recording runs in real time, so the clock decides the position. Slow drawing then never stretches the clip.
        const frames = (function* () {
          for (let moment = 0; moment < 1; ) {
            moment = Math.min(1, (performance.now() - started) / 1000 / clip.seconds);
            setProgress(moment);
            yield { canvas: paint(canvas, moment, true), durationMs: 1000 / 30 };
          }
        })();
        const result = await encodeVideo(frames, { width, height, bitrate: autoBitrate(width, height), format: "webm", signal });
        ({ blob, extension } = result);
        note = result.note ? ` ${result.note}` : "";
      }
      if (signal.aborted) return;
      downloadBlob(blob, `scrolling-page.${extension}`);
      trackEvent("tool_download", { tool: TOOL, type: "single" });
      setMessage(`Saved scrolling-page.${extension}, ${width} x ${height} px (${formatBytes(blob.size)}).${note}`);
    } catch (cause) {
      encoder?.cancel();
      if (cause instanceof CancelledError || signal.aborted) setMessage("Cancelled.");
      else {
        setError(messageOf(cause));
        trackEvent("tool_error", { tool: TOOL, error_code: "export" });
      }
    } finally {
      if (job.current === control) setProgress(null);
    }
  };

  return (
    <Desk
      label="Browser window frame"
      accept={IMAGE_ACCEPT}
      onFiles={open}
      error={error}
      status={`${shot ? shot.name : "Sample screenshot. Paste or drop your own."} Output ${
        mode === "clip" ? `${evenSize(Math.min(clip.width, scene.width))} px wide, ${clip.seconds} seconds.` : `${Math.round(scene.width * scale)} x ${Math.round(scene.height * scale)} px.`
      }`}
      toolbar={
        <>
          <FileButton label="Open screenshot" accept={IMAGE_ACCEPT} onFiles={open} primary />
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      panel={
        <>
          <PanelSection title="Window" open>
            <Segmented
              label="Style"
              value={edit.style}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "minimal", label: "Bar only" },
              ]}
              onChange={(style) => change({ style })}
            />
            <TextField label="Address" value={edit.address} maxLength={300} placeholder="example.com" onChange={(address) => change({ address }, "address")} />
            {[...edit.address.trim()].length > MAX_ADDRESS && <p className="tk-muted">Only the first part shows. Addresses are cut after {MAX_ADDRESS} characters.</p>}
            {edit.style !== "minimal" && <Toggle label="Show tab" checked={edit.tabs} onChange={(tabs) => change({ tabs })} />}
            {edit.style !== "minimal" && edit.tabs && (
              <>
                <TextField label="Tab title" value={title} maxLength={100} onChange={(text) => change({ title: text }, "title")} />
                <div className="tk-actions">
                  <FileButton
                    label={icon ? "Change tab icon" : "Add tab icon"}
                    accept={IMAGE_ACCEPT}
                    onFiles={async ([file]) => {
                      if (!file) return;
                      setError("");
                      try {
                        setIcon((await loadImage(file, file.name)).source);
                      } catch (cause) {
                        setError(messageOf(cause));
                      }
                    }}
                  />
                  {icon && (
                    <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setIcon(null)}>
                      Remove icon
                    </button>
                  )}
                </div>
              </>
            )}
            <Slider
              label="Trim the top"
              hint="Cuts away a browser bar that is already in the screenshot."
              value={crop}
              min={0}
              max={Math.min(400, Math.floor(picture.height / 2))}
              unit="px"
              onChange={setCropTop}
            />
          </PanelSection>
          <PanelSection title="Background and shadow">
            <BackdropFields value={edit} onChange={change} hasPicture={!!backdropPicture} onPicture={setBackdropPicture} />
            <Slider label="Padding" value={edit.padding} min={0} max={200} unit="px" onChange={(padding) => change({ padding }, "padding")} />
            <Slider label="Corner radius" value={edit.radius} min={0} max={16} unit="px" onChange={(radius) => change({ radius }, "radius")} />
            <ShadowField value={edit.shadow} onChange={(shadow) => change({ shadow })} />
          </PanelSection>
          <PanelSection title="Export" open>
            <Segmented
              label="Make a"
              value={mode}
              options={[
                { value: "still", label: "Picture" },
                { value: "clip", label: "Scrolling clip" },
              ]}
              onChange={(next) => {
                setMode(next);
                setPlaying(false);
                setTime(0);
              }}
            />
            {mode === "still" ? (
              <>
                <NumberField label="Width" value={edit.width} min={400} max={4000} unit="px" onChange={(width) => change({ width })} />
                {scene.scale >= MAX_ENLARGE && <p className="gd-warning">This screenshot is small. It is shown at twice its size and not larger.</p>}
              </>
            ) : (
              <>
                {!scene.scrolls && <p className="gd-warning">This screenshot is not taller than the window, so there is nothing to scroll. Use a full page screenshot.</p>}
                <Slider label="Length" value={clip.seconds} min={2} max={10} unit="s" onChange={(value) => setClip({ ...clip, seconds: value })} />
                <Segmented
                  label="Clip width"
                  value={clip.width}
                  options={[480, 640, 800, 1080].map((value) => ({ value, label: `${value}` }))}
                  onChange={(width) => setClip({ ...clip, width })}
                />
                <Segmented
                  label="File type"
                  value={clip.format}
                  options={[
                    { value: "gif", label: "GIF" },
                    { value: "webm", label: "WebM" },
                  ]}
                  onChange={(format) => setClip({ ...clip, format })}
                />
                {clip.format === "webm" && <p className="tk-muted">WebM is recorded live, so it takes as long as the clip. Keep this tab open in front.</p>}
                {edit.bgType === "none" && <p className="tk-muted">Clips have no transparency. Clear areas become white.</p>}
                {progress === null ? (
                  <div className="tk-actions">
                    <button type="button" className="tk-btn" disabled={!scene.scrolls} onClick={makeClip}>
                      Download {clip.format === "gif" ? "GIF" : "WebM"}
                    </button>
                  </div>
                ) : (
                  <ProgressBar value={progress * 100} label="Making the clip" onCancel={() => job.current?.abort()} />
                )}
                <p className="tk-muted" role="status">
                  {message}
                </p>
              </>
            )}
          </PanelSection>
          {mode === "still" && (
            <ExportBar tool={TOOL} name="browser-window" render={render} signature={JSON.stringify([edit, exportScale, crop, picture.id, !!icon, backdropPicture?.width, backdropPicture?.height])}>
              <Segmented
                label="Export size"
                value={exportScale}
                options={[
                  { value: 1, label: "1x" },
                  { value: 2, label: "2x" },
                ]}
                onChange={setExportScale}
              />
            </ExportBar>
          )}
          <p className="tk-muted">
            Comparing two versions? Frame both, then join them in the <Link href="/before-after-slider/">Before/After Slider</Link>.
          </p>
        </>
      }
      tray={
        mode === "clip" && scene.scrolls ? (
          <div className="tk-actions">
            <button type="button" className="gd-mini" onClick={() => setPlaying(!playing)}>
              {playing ? "Pause" : "Play"}
            </button>
            <Slider
              label="Position in the clip"
              value={Math.round(time * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(value) => {
                setPlaying(false);
                setTime(value / 100);
              }}
            />
          </div>
        ) : undefined
      }
    >
      <Stage
        width={scene.width}
        height={scene.height}
        draw={draw}
        className={edit.bgType === "none" ? "gd-checker" : undefined}
        label={`Preview of ${shot ? shot.name : "the sample screenshot"} in a browser window showing ${edit.address || "no address"}`}
      />
    </Desk>
  );
}
