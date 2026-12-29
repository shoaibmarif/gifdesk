"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { downloadBlob, formatBytes, formatNumber, replaceExtension, trackEvent } from "#shared/core";
import { ProgressBar, Results, Slider, Toggle, useDebounced } from "#shared/ui";
import { context2d, makeCanvas } from "../../lib/export/canvas.ts";
import { CancelledError } from "../../lib/gif/client.ts";
import { readGif, type GifDoc } from "../../lib/gif/clip.ts";
import type { Gif } from "../../lib/gif/decode.ts";
import { framePlayer, videoSteps } from "../../lib/gif/frames.ts";
import { autoBitrate, encodeVideo, evenSize, type VideoResult } from "../../lib/video/encode.ts";
import { ColorField, Desk, FileButton, PanelSection, Segmented } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";
import { ImageLoader } from "../desk/ImageLoader.tsx";
import { duskGif } from "./gif-sample.ts";
import { GifPlayers, prefersStill } from "./GifPlayers.tsx";

const TOOL = "gif-to-video";
const ACCEPT = ".gif,image/gif";

interface Settings {
  format: "mp4" | "webm";
  loops: number;
  background: string;
  /** Percent. */
  scale: number;
  resample: boolean;
  /** Mbps, or 0 for automatic. */
  mbps: number;
}
interface Outcome {
  key: string;
  docId: string;
  video?: VideoResult & { url: string };
  error?: string;
}

const DEFAULTS: Settings = { format: "mp4", loops: 1, background: "#ffffff", scale: 100, resample: false, mbps: 0 };

/** The drawn size, and the file size after rounding up to even numbers. */
function sizeOf(gif: Gif, scale: number) {
  const width = Math.max(1, Math.round((gif.width * scale) / 100));
  const height = Math.max(1, Math.round((gif.height * scale) / 100));
  return { width, height, outWidth: evenSize(width), outHeight: evenSize(height) };
}

async function convert(gif: Gif, settings: Settings, onProgress: (fraction: number) => void, signal: AbortSignal) {
  const { width, height, outWidth, outHeight } = sizeOf(gif, settings.scale);
  const steps = videoSteps(gif, settings.resample);
  onProgress(0);
  const small = makeCanvas(gif.width, gif.height);
  const big = makeCanvas(outWidth, outHeight);
  const [from, to] = [context2d(small), context2d(big)];
  const player = framePlayer(gif);
  function* frames() {
    for (let loop = 0; loop < settings.loops; loop++) {
      for (const { at, ms } of steps) {
        const pixels = player.at(at);
        if (pixels) {
          from.putImageData(new ImageData(pixels, gif.width, gif.height), 0, 0);
          to.fillStyle = settings.background;
          to.fillRect(0, 0, outWidth, outHeight);
          // Stretched first, so the pixel added for even sizes repeats the edge instead of showing a line.
          if (outWidth !== width || outHeight !== height) {
            to.drawImage(small, 0, 0, outWidth, outHeight);
            to.fillRect(0, 0, width, height);
          }
          to.drawImage(small, 0, 0, width, height);
        }
        yield { canvas: big, durationMs: ms };
      }
    }
  }
  return encodeVideo(frames(), {
    width: outWidth,
    height: outHeight,
    bitrate: settings.mbps ? settings.mbps * 1e6 : autoBitrate(outWidth, outHeight),
    format: settings.format,
    onFrame: (done) => onProgress(done / (steps.length * settings.loops)),
    signal,
  });
}

export default function GifToVideo() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [doc, setDoc] = useState<GifDoc | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [progress, setProgress] = useState(0);
  const [requested, setRequested] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sampleRound, setSampleRound] = useState(0);
  const [canMp4] = useState(() => typeof VideoEncoder !== "undefined");
  const [still] = useState(prefersStill);
  const run = useRef<AbortController | null>(null);
  const loads = useRef(0);

  useEffect(() => {
    const mine = ++loads.current;
    duskGif()
      .then(readGif)
      .then((next) => mine === loads.current && setDoc(next))
      .catch((cause) => mine === loads.current && setError(messageOf(cause)));
    return () => {
      loads.current++;
    };
  }, [sampleRound]);
  const url = outcome?.video?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  const steady = useDebounced(settings, 400);
  const key = doc ? `${doc.id}|${JSON.stringify(steady)}` : "";
  // MP4 is quick, so it follows every change. Recording in real time waits for the button.
  const go = Boolean(key) && ((steady.format === "mp4" && canMp4) || requested === key);

  useEffect(() => {
    if (!doc || !go) return;
    const control = new AbortController();
    run.current = control;
    convert(doc.gif, steady, setProgress, control.signal)
      .then((video) => !control.signal.aborted && setOutcome({ key, docId: doc.id, video: { ...video, url: URL.createObjectURL(video.blob) } }))
      .catch((cause) => {
        if (cause instanceof CancelledError) return;
        setOutcome({ key, docId: doc.id, error: messageOf(cause) });
        trackEvent("tool_error", { tool: TOOL, error_code: "convert" });
      });
    return () => control.abort();
  }, [doc, steady, key, go, attempt]);

  const mine = outcome && outcome.docId === doc?.id ? outcome : null;
  const fresh = mine?.key === key && steady === settings;
  const busy = Boolean(doc) && go && !fresh;
  const video = mine?.video;
  const items = useMemo(() => (doc ? [{ label: "GIF", note: formatBytes(doc.bytes.length), gif: doc.gif }] : []), [doc]);
  const change = (part: Partial<Settings>) => setSettings((old) => ({ ...old, ...part }));

  const open = async ([file]: File[]) => {
    if (!file) return;
    const load = ++loads.current;
    try {
      const next = await readGif(file);
      if (load !== loads.current) return;
      setDoc(next);
      setError("");
      setStatus(`Opened ${next.name}.`);
    } catch (cause) {
      if (load !== loads.current) return;
      setError(messageOf(cause));
      trackEvent("tool_error", { tool: TOOL, error_code: "open" });
    }
  };

  const seconds = doc ? framePlayer(doc.gif).total / 1000 : 0;
  const size = doc ? sizeOf(doc.gif, settings.scale) : null;
  const padded = size && (size.outWidth !== size.width || size.outHeight !== size.height);
  const before = doc?.bytes.length ?? 0;
  const after = video?.blob.size ?? 0;
  const length = seconds * settings.loops;
  const realTime = settings.format === "webm" || !canMp4;

  return (
    <Desk
      label="GIF to video converter"
      accept={ACCEPT}
      onFiles={open}
      status={status}
      error={error || (fresh ? mine?.error : "")}
      toolbar={
        <>
          <FileButton label="Open a GIF" accept={ACCEPT} onFiles={open} primary />
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => {
              setSettings(DEFAULTS);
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
          {doc?.gif.truncated && <p className="gd-warning">This file is cut short. We used every frame up to the last complete one.</p>}
          {doc?.gif.frames.length === 1 && <p className="gd-warning">This GIF has one frame, so the video will be a still picture.</p>}
          {padded && (
            <p className="gd-warning">
              Video sizes must be even numbers, so we add 1 px: {size.width} x {size.height} becomes {size.outWidth} x {size.outHeight}.
            </p>
          )}
          {fresh && video?.note && <p className="gd-warning">{video.note}</p>}
          {fresh && video && after >= before && (
            <p className="gd-warning">The video is not smaller than this GIF. Try a lower bitrate, fewer loops or a smaller size.</p>
          )}
        </>
      }
      panel={
        <>
          <div className="gd-export">
            <Results
              items={[
                { label: "GIF", value: doc ? formatBytes(before) : "...", hint: doc ? `${doc.gif.width} x ${doc.gif.height} px, ${formatNumber(seconds, 2)} s` : undefined },
                {
                  label: "Video",
                  value: fresh && video ? formatBytes(after) : "...",
                  hint: size ? `${size.outWidth} x ${size.outHeight} px, ${formatNumber(length, 2)} s` : undefined,
                  main: true,
                },
                { label: "Saved", value: fresh && video ? (after < before ? `${formatNumber((1 - after / before) * 100, 1)}%` : "Nothing") : "..." },
              ]}
            />
            {busy && steady === settings && (
              <ProgressBar
                value={progress * 100}
                label={realTime ? `Recording, about ${formatNumber(length, 0)} s` : "Converting"}
                onCancel={() => {
                  run.current?.abort();
                  setRequested("");
                  setOutcome({ key, docId: doc?.id ?? "", error: "Stopped. Press Convert to start again." });
                }}
              />
            )}
            <div className="tk-actions">
              <button
                type="button"
                className="tk-btn"
                disabled={!fresh || !video}
                onClick={() => {
                  if (!video || !doc) return;
                  const name = replaceExtension(doc.name, video.extension);
                  downloadBlob(video.blob, name);
                  trackEvent("tool_download", { tool: TOOL, type: "single" });
                  setStatus(`Saved ${name} (${formatBytes(after)}).`);
                }}
              >
                Download {(fresh && video ? video.extension : settings.format) === "mp4" ? "MP4" : "WebM"}
              </button>
              {doc && !busy && !(fresh && video) && steady === settings && (
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost"
                  onClick={() => {
                    setProgress(0);
                    setOutcome(null);
                    setRequested(key);
                    // MP4 needs no request, so only this starts it again after Stop.
                    setAttempt((n) => n + 1);
                  }}
                >
                  Convert{realTime ? ` (takes about ${formatNumber(length, 0)} s)` : ""}
                </button>
              )}
            </div>
          </div>
          <PanelSection title="Video" open>
            <Segmented
              label="Format"
              value={settings.format}
              options={[
                { value: "mp4", label: "MP4" },
                { value: "webm", label: "WebM" },
              ]}
              onChange={(format) => change({ format })}
            />
            <p className="tk-muted">
              {settings.format === "webm"
                ? "WebM is recorded while the GIF plays, so a 20 second video takes 20 seconds."
                : canMp4
                  ? "MP4 (H.264) plays on almost every phone, computer and site."
                  : "This browser has no MP4 encoder. We will record a video in real time instead."}
            </p>
            <Slider label="Play it" value={settings.loops} min={1} max={10} unit={settings.loops === 1 ? "time" : "times"} onChange={(loops) => change({ loops })} />
            <ColorField label="Colour behind clear areas" value={settings.background} onChange={(background) => change({ background })} />
            <Slider label="Size" value={settings.scale} min={50} max={200} unit="%" onChange={(scale) => change({ scale })} />
            <Segmented
              label="Frame timing"
              value={settings.resample ? "30" : "own"}
              options={[
                { value: "own", label: "Same as GIF" },
                { value: "30", label: "Even 30 fps" },
              ]}
              onChange={(value) => change({ resample: value === "30" })}
            />
          </PanelSection>
          <PanelSection title="Advanced">
            <Toggle
              label="Automatic bitrate"
              checked={settings.mbps === 0}
              hint={size ? `Picked from the size: ${formatNumber(autoBitrate(size.outWidth, size.outHeight) / 1e6, 1)} Mbps.` : undefined}
              onChange={(on) => change({ mbps: on ? 0 : 2 })}
            />
            {settings.mbps > 0 && <Slider label="Bitrate" value={settings.mbps} min={0.5} max={8} step={0.5} unit="Mbps" onChange={(mbps) => change({ mbps })} />}
            <p className="tk-muted">
              Need to stay with GIF? <Link href="/gif-compressor/">Make the GIF smaller</Link>.
            </p>
          </PanelSection>
        </>
      }
    >
      {doc ? (
        <div className="gt-pair">
          <GifPlayers items={items} background={settings.background} />
          {video && (
            <figure>
              <video key={video.url} className="gt-picture" src={video.url} controls muted loop playsInline autoPlay={!still} aria-label="Converted video" />
              <figcaption>
                <strong>Video</strong> {fresh ? formatBytes(after) : "from the previous settings"}
              </figcaption>
            </figure>
          )}
        </div>
      ) : (
        <ImageLoader label="Drawing a sample GIF" />
      )}
    </Desk>
  );
}
