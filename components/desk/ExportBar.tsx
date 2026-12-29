"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { downloadBlob, formatBytes, trackEvent } from "#shared/core";
import { Slider } from "#shared/ui";
import { canvasToBlob, copyCanvas, type ImageFormat } from "../../lib/export/canvas.ts";
import { BesideUndo, Segmented } from "./Desk.tsx";

type Render = () => HTMLCanvasElement | Promise<HTMLCanvasElement>;

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

const COPIED = "Copied. Paste it anywhere.";

/** The copy button sits in the toolbar, so an error down here may be out of sight. */
const showError = (node: HTMLElement | null) => node?.scrollIntoView({ block: "nearest" });

/** Download for tools whose result is one still picture, plus a copy button beside undo and redo. */
export function ExportBar({
  tool,
  name,
  render,
  signature,
  formats = ["png", "jpg", "webp"],
  quality: startQuality = 90,
  minQuality = 60,
  matte = "#ffffff",
  disabled = false,
  children,
}: {
  tool: string;
  /** File name without extension. */
  name: string;
  render: Render;
  /** Changes whenever the picture changes; refreshes the size estimate once things settle. */
  signature: unknown;
  /** The first one is the default. */
  formats?: ImageFormat[];
  quality?: number;
  minQuality?: number;
  matte?: string;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const [format, setFormat] = useState<ImageFormat>(formats[0] ?? "png");
  const [quality, setQuality] = useState(startQuality);
  const [size, setSize] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const latest = useRef(render);
  useEffect(() => {
    latest.current = render;
  });
  useEffect(() => {
    if (disabled) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const blob = await canvasToBlob(await latest.current(), format, quality, matte);
        if (live) setSize(blob.size);
      } catch {
        if (live) setSize(null);
      }
    }, 700);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [signature, format, quality, matte, disabled]);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await work());
    } catch (cause) {
      setError(messageOf(cause));
      trackEvent("tool_error", { tool, error_code: "export" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="gd-export">
      {children}
      {formats.length > 1 && (
        <Segmented
          label="File type"
          value={format}
          options={formats.map((value) => ({ value, label: value.toUpperCase() }))}
          onChange={setFormat}
        />
      )}
      {format !== "png" && <Slider label="Quality" value={quality} min={minQuality} max={100} unit="%" onChange={setQuality} />}
      <div className="tk-actions">
        <button
          type="button"
          className="tk-btn"
          disabled={disabled || busy}
          onClick={() =>
            run(async () => {
              const blob = await canvasToBlob(await render(), format, quality, matte);
              downloadBlob(blob, `${name}.${format}`);
              trackEvent("tool_download", { tool, type: "single" });
              return `Saved ${name}.${format} (${formatBytes(blob.size)}).`;
            })
          }
        >
          {busy ? "Working..." : `Download ${format.toUpperCase()}`}
        </button>
      </div>
      <BesideUndo>
        <button
          type="button"
          aria-label="Copy picture"
          title="Copy picture"
          disabled={disabled || busy}
          onClick={async () => {
            await run(async () => (await copyCanvas(render), COPIED));
            setTimeout(() => setMessage((now) => (now === COPIED ? "" : now)), 2500);
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={message === COPIED ? "m5 12.5 4.5 4.5L19 7.5" : "M10 9h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM5 15a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1"} />
          </svg>
        </button>
      </BesideUndo>
      <p className="tk-muted" role="status">
        {message || (size !== null && !disabled ? `About ${formatBytes(size)}` : "")}
      </p>
      {error && (
        <p className="tk-error" role="alert" ref={showError}>
          {error}
        </p>
      )}
    </div>
  );
}
