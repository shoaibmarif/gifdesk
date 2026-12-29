"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { replaceExtension, trackEvent } from "#shared/core";
import { Select, Slider, Toggle } from "#shared/ui";
import { context2d, makeCanvas } from "../../lib/export/canvas.ts";
import { CancelledError } from "../../lib/gif/client.ts";
import { NO_CROP, type Crop } from "../../lib/gif/crop.ts";
import { MAX_CLIP_SECONDS, moveTrim, parseDelays, planClip, totalSeconds, type Trim } from "../../lib/gif/timeline.ts";
import { openVideo, type Clip } from "../../lib/video/clip.ts";
import { Desk, FileButton, NumberField, PanelSection, Segmented, TextField, ColorField, UndoButtons } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { sampleFrame } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";
import {
  canSaveWebp,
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
  type Format,
  type LookSettings,
  type Movie,
} from "./gifShared.tsx";

const TOOL = "video-to-gif";
const ACCEPT = "video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.m4v,.webm,.mov";
const WIDTHS = [240, 320, 480, 640, 800, 1080];

interface Settings extends LookSettings {
  width: number;
  fps: number;
  trim: Trim;
  speed: number;
  reverse: boolean;
  boomerang: boolean;
  crop: Crop;
  caption: string;
  captionAt: "top" | "bottom";
  captionColor: string;
  differencing: boolean;
  delays: string;
  format: Format;
}


function startSettings(clip: Clip): Settings {
  return {
    ...LOOK_DEFAULTS,
    width: 480,
    fps: 12,
    trim: moveTrim({ start: 0, end: 5 }, "end", 5, clip.duration),
    speed: 1,
    reverse: false,
    boomerang: false,
    crop: NO_CROP,
    caption: "",
    captionAt: "bottom",
    captionColor: "#ffffff",
    differencing: false,
    delays: "",
    format: "gif",
  };
}

/** The example is drawn, not a video file: a ball that bounces twice in five seconds. */
const sampleClip = (): Clip => ({
  name: "sample-ball.mp4",
  width: 960,
  height: 720,
  duration: 8,
  read: async (time, draw, signal) => {
    if (signal?.aborted) throw new CancelledError();
    return draw(sampleFrame((time / 2.5) % 1, 960, 720));
  },
  close: () => {},
});

export default function VideoToGif() {
  const [open, setOpen] = useState(() => ({ clip: sampleClip(), id: 0 }));
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const latest = useRef({ clip: open.clip, request: 0 });
  useEffect(() => {
    const now = latest.current;
    return () => {
      now.request++;
      now.clip.close();
    };
  }, []);

  const show = (clip: Clip) => {
    latest.current.clip.close();
    latest.current.clip = clip;
    setOpen((old) => ({ clip, id: old.id + 1 }));
    setLoading("");
    setError("");
  };
  const load = async ([file]: File[]) => {
    if (!file) return;
    const request = ++latest.current.request;
    setLoading(`Opening ${file.name}`);
    setError("");
    try {
      const clip = await openVideo(file);
      if (request === latest.current.request) show(clip);
      else clip.close();
    } catch (problem) {
      if (request !== latest.current.request) return;
      setLoading("");
      setError(messageOf(problem));
      trackEvent("tool_error", { tool: TOOL, error_code: "open_failed" });
    }
  };
  return (
    <Editor
      key={open.id}
      clip={open.clip}
      isSample={open.clip.name === "sample-ball.mp4"}
      loading={loading}
      error={error}
      onFiles={load}
      onReset={() => {
        latest.current.request++;
        show(sampleClip());
      }}
    />
  );
}

/** Copy of one moment, small enough to show on screen. */
const readFrame = (clip: Clip, time: number, longSide: number, signal: AbortSignal) =>
  clip.read(
    time,
    (picture) => {
      const scale = Math.min(1, longSide / Math.max(clip.width, clip.height));
      const canvas = makeCanvas(clip.width * scale, clip.height * scale);
      context2d(canvas).drawImage(picture, 0, 0, canvas.width, canvas.height);
      return canvas;
    },
    signal,
  );

type Look = Pick<Settings, "crop" | "caption" | "captionAt" | "captionColor">;

/** Draws a whole picture (its own size does not matter) cropped, with its caption. */
function drawOutput(c: CanvasRenderingContext2D, picture: CanvasImageSource, from: { width: number; height: number }, width: number, height: number, look: Look) {
  const { crop } = look;
  c.imageSmoothingQuality = "high";
  c.drawImage(picture, crop.x * from.width, crop.y * from.height, crop.width * from.width, crop.height * from.height, 0, 0, width, height);
  if (!look.caption.trim()) return;
  const size = Math.min(width * 0.09, height * 0.16);
  outlinedText(c, look.caption.trim(), width / 2, look.captionAt === "top" ? size : height - size, size, look.captionColor, width * 0.94);
}

const seconds = (value: number) => `${value.toFixed(1)} s`;

function Editor({
  clip,
  isSample,
  loading,
  error,
  onFiles,
  onReset,
}: {
  clip: Clip;
  isSample: boolean;
  loading: string;
  error: string;
  onFiles: (files: File[]) => void;
  onReset: () => void;
}) {
  const history = useUndoable(() => startSettings(clip));
  const s = history.value;
  const set = (change: Partial<Settings>, tag = "") => history.set((old) => ({ ...old, ...change }), tag);

  const [webp] = useState(canSaveWebp);
  const [custom, setCustom] = useState(() => !WIDTHS.includes(s.width));
  const [adjusting, setAdjusting] = useState(false);
  const [playing, setPlaying] = useState(() => !prefersStill());
  const [shownTime, setShownTime] = useState(s.trim.start);
  const [view, setView] = useState<HTMLCanvasElement | null>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [readError, setReadError] = useState("");
  const maker = useMaker(TOOL);
  const busy = maker.progress !== null;

  const width = s.width;
  const height = Math.max(1, Math.round((width * s.crop.height * clip.height) / (s.crop.width * clip.width)));
  const { trim, fps, speed, reverse, boomerang, delays, crop, caption, captionAt, captionColor } = s;
  const delayList = useMemo(() => parseDelays(delays), [delays]);
  const plan = useMemo(
    () => planClip({ ...trim, fps, speed, reverse, boomerang, delays: delayList ?? [] }),
    [trim, fps, speed, reverse, boomerang, delayList],
  );
  const movie = useMemo<Movie>(
    () => ({
      width,
      height,
      delays: plan.map((frame) => frame.delay),
      paint: (index, context, signal) =>
        clip.read(
          plan[index]?.time ?? 0,
          (picture) => drawOutput(context, picture, clip, width, height, { crop, caption, captionAt, captionColor }),
          signal,
        ),
      format: s.format,
      plays: playsOf({ loop: s.loop, loopCount: s.loopCount, colors: s.colors, dither: s.dither }),
      colors: s.colors,
      dither: s.dither,
      differencing: s.differencing,
      transparent: false,
      sharedPalette: false,
    }),
    [clip, plan, width, height, crop, caption, captionAt, captionColor, s.format, s.loop, s.loopCount, s.colors, s.dither, s.differencing],
  );
  const bytes = useEstimate(movie, busy);

  // Ten small pictures for the timeline.
  useEffect(() => {
    const job = new AbortController();
    void (async () => {
      for (let i = 0; i < 10; i++) {
        const picture = await readFrame(clip, ((i + 0.5) / 10) * clip.duration, 120, job.signal);
        const url = picture.toDataURL("image/jpeg", 0.7);
        if (!job.signal.aborted) setThumbs((old) => [...old.slice(0, i), url]);
      }
    })().catch(() => {});
    return () => job.abort();
  }, [clip]);

  // The preview reads frames as it goes and skips some when the video is slow to read, so long clips use no extra memory.
  useEffect(() => {
    if (busy) return;
    const job = new AbortController();
    const show = async (time: number) => {
      const picture = await readFrame(clip, time, 800, job.signal);
      if (!job.signal.aborted) setView(picture);
    };
    const play = async () => {
      const ends: number[] = [];
      let total = 0;
      for (const frame of plan) ends.push((total += frame.delay * 10));
      const began = performance.now();
      let last = -1;
      while (!job.signal.aborted) {
        const at = (performance.now() - began) % total;
        const index = Math.max(0, ends.findIndex((end) => at < end));
        if (index !== last) await show(plan[index]?.time ?? 0);
        last = index;
        await new Promise((resolve) => setTimeout(resolve, Math.max(5, (ends[index] ?? 0) - ((performance.now() - began) % total))));
      }
    };
    (playing ? play() : show(shownTime)).catch((problem: unknown) => {
      if (!job.signal.aborted) setReadError(messageOf(problem));
    });
    return () => job.abort();
  }, [clip, plan, playing, shownTime, busy]);

  const draw = useCallback(
    (c: CanvasRenderingContext2D) => {
      if (!view) return;
      if (adjusting) c.drawImage(view, 0, 0, clip.width, clip.height);
      else drawOutput(c, view, view, width, height, { crop, caption, captionAt, captionColor });
    },
    [view, adjusting, clip, width, height, crop, caption, captionAt, captionColor],
  );

  const trimTo = (edge: "start" | "end", value: number) => {
    const next = moveTrim(trim, edge, value, clip.duration);
    set({ trim: next }, `trim-${edge}`);
    setShownTime(edge === "start" ? next.start : Math.max(next.start, next.end - 1 / fps));
    setPlaying(false);
  };
  const setCrop = (next: Crop) => set({ crop: next }, "crop");
  const last = Math.max(0.1, Math.floor(clip.duration * 10) / 10);
  const length = trim.end - trim.start;
  const megabytes = Math.round((width * height * 4 * 4) / 1e6);

  return (
    <Desk
      label="Video to GIF desk"
      accept={ACCEPT}
      onFiles={onFiles}
      status={loading || `${clip.name}, ${seconds(clip.duration)}, ${clip.width} x ${clip.height} px. ${isSample ? "This is a drawn example. Drop your own video to start." : ""}`}
      error={error || readError}
      toolbar={
        <>
          <FileButton label="Open video" accept={ACCEPT} onFiles={onFiles} primary />
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={onReset}>
            Reset
          </button>
        </>
      }
      tray={
        <>
          <div className="gm-trim" role="group" aria-label="Trim the video">
            <div className="gm-trim-pictures" aria-hidden="true">
              {thumbs.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- local data URL
                <img key={i} src={url} alt="" />
              ))}
            </div>
            <div className="gm-trim-shade" style={{ left: 0, width: `${(trim.start / last) * 100}%` }} />
            <div className="gm-trim-shade" style={{ right: 0, width: `${(1 - trim.end / last) * 100}%` }} />
            {(["start", "end"] as const).map((edge) => (
              <input
                key={edge}
                type="range"
                dir="ltr"
                min={0}
                max={last}
                step={0.1}
                value={trim[edge]}
                aria-label={edge === "start" ? "Start of the GIF" : "End of the GIF"}
                aria-valuetext={seconds(trim[edge])}
                onChange={(event) => trimTo(edge, Number(event.target.value))}
              />
            ))}
          </div>
          <MakeBar tool={TOOL} movie={movie} name={replaceExtension(clip.name, s.format)} maker={maker} bytes={bytes} onStart={() => setAdjusting(false)} />
        </>
      }
      panel={
        <>
          <PanelSection title="Trim" open>
            <div className="gd-row">
              <NumberField label="Start" value={trim.start} min={0} max={last} step={0.1} unit="s" onChange={(value) => trimTo("start", value)} />
              <NumberField label="End" value={trim.end} min={0.1} max={last} step={0.1} unit="s" onChange={(value) => trimTo("end", value)} />
            </div>
            <p className="tk-field-hint">
              {seconds(length)} selected. The longest selection is {MAX_CLIP_SECONDS} seconds.
            </p>
            {length > 10.05 && <p className="gd-warning">Clips over 10 seconds make very large GIFs. Trim it, or lower the width and frame rate.</p>}
          </PanelSection>
          <PanelSection title="Size and frame rate" open>
            <Select
              label="Width"
              value={custom ? "custom" : String(width)}
              options={[
                ...WIDTHS.map((w) => ({ value: String(w), label: w === 1080 ? "1080 px (high quality)" : `${w} px` })),
                { value: "custom", label: "Custom" },
              ]}
              onChange={(value) => {
                setCustom(value === "custom");
                if (value !== "custom") set({ width: Number(value) });
              }}
              hint={`The height follows the picture: ${height} px.`}
            />
            {custom && <NumberField label="Custom width" value={width} min={100} max={1080} unit="px" onChange={(value) => set({ width: value })} />}
            {width > 800 && (
              <p className="gd-warning">
                High quality mode needs about {megabytes} MB of memory while it works, and the file can be very large. Keep the clip short.
              </p>
            )}
            {width > crop.width * clip.width + 1 && <p className="tk-field-hint">This is wider than the video, so the picture will look softer.</p>}
            <Slider label="Frames per second" value={fps} min={5} max={25} onChange={(value) => set({ fps: value }, "fps")} hint="10 to 12 suits most clips. Use more for fast movement." />
          </PanelSection>
          <PanelSection title="Speed and direction">
            <Slider label="Speed" value={speed} min={0.5} max={2} step={0.1} unit="x" onChange={(value) => set({ speed: value }, "speed")} />
            <Toggle label="Play backwards" checked={reverse} onChange={(value) => set({ reverse: value })} />
            <Toggle label="Boomerang" hint="Plays forward, then back. Almost doubles the frames." checked={boomerang} onChange={(value) => set({ boomerang: value })} />
            <LoopFields value={s} onChange={(change) => set(change)} />
          </PanelSection>
          <PanelSection title="Crop">
            <CropFields crop={crop} width={clip.width} height={clip.height} adjusting={adjusting} onAdjust={setAdjusting} onChange={setCrop} />
          </PanelSection>
          <PanelSection title="Caption">
            <TextField label="Caption" value={caption} maxLength={80} placeholder="One short line" onChange={(value) => set({ caption: value }, "caption")} />
            <Segmented
              label="Position"
              value={captionAt}
              options={[
                { value: "top", label: "Top" },
                { value: "bottom", label: "Bottom" },
              ]}
              onChange={(value) => set({ captionAt: value })}
            />
            <ColorField label="Caption colour" value={captionColor} onChange={(value) => set({ captionColor: value }, "caption-color")} />
          </PanelSection>
          <PanelSection title="Colours and format">
            {s.format === "gif" && <ColourFields value={s} onChange={(change) => set(change)} />}
            {webp ? (
              <Segmented
                label="Save as"
                value={s.format}
                options={[
                  { value: "gif", label: "GIF" },
                  { value: "webp", label: "WebP animation" },
                ]}
                onChange={(format) => set({ format })}
              />
            ) : (
              <p className="tk-field-hint">This browser cannot save WebP, so only GIF is offered. Chrome, Edge and Firefox can save WebP.</p>
            )}
            {s.format === "webp" && <p className="tk-field-hint">WebP keeps full colour at quality 80. Some chat apps and older programs only accept GIF.</p>}
          </PanelSection>
          <PanelSection title="Advanced">
            <Toggle
              label="Store only what changes"
              hint="Good for screen recordings, where most of the picture stands still."
              checked={s.differencing}
              onChange={(value) => set({ differencing: value })}
            />
            <TextField label="Delay per frame, in seconds" value={delays} maxLength={4000} rows={2} placeholder="0.5, , 0.1" onChange={(value) => set({ delays: value }, "delays")} />
            <p className="tk-field-hint">
              Separate the frames with commas, starting at frame 1. Leave a place empty to keep the normal delay of {Math.round(100 / fps) / 100} s. Use 0.02 to 10.
            </p>
            {delayList === null && <p className="tk-error">Use only numbers from 0.02 to 10 with commas between them. The list is ignored for now.</p>}
          </PanelSection>
        </>
      }
    >
      <div className="gm-view">
        <Stage
          width={adjusting ? clip.width : width}
          height={adjusting ? clip.height : height}
          draw={draw}
          maxHeight="52vh"
          label={adjusting ? "Whole video picture with the crop box" : `GIF preview${caption.trim() ? ` with the caption ${caption.trim()}` : ""}`}
        >
          {adjusting && <CropOverlay crop={crop} width={clip.width} height={clip.height} onChange={setCrop} />}
        </Stage>
        <div className="gm-controls">
          <button type="button" className="gd-mini" disabled={busy} onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </button>
          <span>
            {plan.length} {plan.length === 1 ? "frame" : "frames"}, {seconds(totalSeconds(plan))}
          </span>
        </div>
      </div>
    </Desk>
  );
}
