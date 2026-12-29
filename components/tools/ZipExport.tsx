"use client";

import { useState, type ReactNode } from "react";
import { downloadBlob, formatBytes, trackEvent, zipBlobs } from "#shared/core";
import { Select, Slider } from "#shared/ui";
import { canvasToBlob, type ImageFormat } from "../../lib/export/canvas.ts";
import { Segmented } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";

export interface ZipItem {
  /** File name without extension. */
  name: string;
  /** Shown on the single download button. */
  label: string;
  render: () => HTMLCanvasElement;
}

/** Saves several pictures as one ZIP, or one at a time. Draws them one by one to keep memory low. */
export function ZipExport({
  tool,
  name,
  items,
  formats,
  quality: startQuality = 90,
  matte = "#ffffff",
  children,
}: {
  tool: string;
  name: string;
  items: ZipItem[];
  formats: ImageFormat[];
  quality?: number;
  matte?: string;
  children?: ReactNode;
}) {
  const [format, setFormat] = useState<ImageFormat>(formats[0] ?? "png");
  const [quality, setQuality] = useState(startQuality);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(0);
  const one = items[picked] ?? items[0];

  const save = async (picked: ZipItem[]) => {
    setBusy(true);
    setError("");
    try {
      const files: { name: string; blob: Blob }[] = [];
      for (const [i, item] of picked.entries()) {
        setMessage(`Saving ${i + 1} of ${picked.length}...`);
        files.push({ name: `${item.name}.${format}`, blob: await canvasToBlob(item.render(), format, quality, matte) });
      }
      const single = files.length === 1 ? files[0] : undefined;
      const blob = single?.blob ?? (await zipBlobs(files, 0));
      const file = single?.name ?? `${name}.zip`;
      downloadBlob(blob, file);
      trackEvent("tool_download", { tool, type: single ? "single" : "zip" });
      setMessage(`Saved ${file} (${formatBytes(blob.size)}).`);
    } catch (cause) {
      setMessage("");
      setError(messageOf(cause));
      trackEvent("tool_error", { tool, error_code: "export" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="gd-export">
      {children}
      <Segmented label="File type" value={format} options={formats.map((value) => ({ value, label: value.toUpperCase() }))} onChange={setFormat} />
      {format !== "png" && <Slider label="Quality" value={quality} min={60} max={100} unit="%" onChange={setQuality} />}
      <div className="tk-actions">
        <button type="button" className="tk-btn" disabled={busy} onClick={() => save(items)}>
          {busy ? "Working..." : `Download ZIP (${items.length} files)`}
        </button>
      </div>
      {one && (
        <>
          <Select
            label="Save one file"
            value={String(items.indexOf(one))}
            options={items.map((item, i) => ({ value: String(i), label: item.label }))}
            onChange={(value) => setPicked(Number(value))}
          />
          <button type="button" className="gd-mini" disabled={busy} onClick={() => save([one])}>
            Download {one.label}
          </button>
        </>
      )}
      <p className="tk-muted" role="status">
        {message}
      </p>
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
