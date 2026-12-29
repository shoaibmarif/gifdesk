"use client";

import { useRef, useState, type ReactNode } from "react";
import { makeCanvas, context2d } from "../../lib/export/canvas.ts";
import { BesideUndo } from "./Desk.tsx";

const thumbs = new WeakMap<CanvasImageSource, string>();
/** Small data URL of a picture, made once and remembered. */
export function thumbUrl(source: HTMLCanvasElement, size = 120): string {
  const known = thumbs.get(source);
  if (known) return known;
  const scale = Math.min(1, size / Math.max(source.width, source.height));
  const small = makeCanvas(source.width * scale, source.height * scale);
  context2d(small).drawImage(source, 0, 0, small.width, small.height);
  const url = small.toDataURL("image/png");
  thumbs.set(source, url);
  return url;
}

export interface StripItem {
  id: string;
  thumb: string;
  label: string;
  /** Short badge under the picture, such as a frame delay. */
  note?: string;
}

/** The film-strip tray. Drag to reorder, or select a frame and use Ctrl with the arrow keys. Delete sits beside undo and redo. */
export function FilmStrip({
  label,
  items,
  selected,
  onSelect,
  onMove,
  onRemove,
  onDuplicate,
  children,
}: {
  label: string;
  items: StripItem[];
  selected?: number;
  onSelect?: (index: number) => void;
  onMove?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  onDuplicate?: (index: number) => void;
  /** Extra buttons at the end of the strip. */
  children?: ReactNode;
}) {
  const dragged = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const active = selected !== undefined ? items[selected] : undefined;
  const focus = (index: number) => {
    onSelect?.(index);
    (list.current?.children[index]?.querySelector("button") as HTMLButtonElement | null)?.focus();
  };
  return (
    <div className="gd-strip">
      <ol ref={list} aria-label={label}>
        {items.map((item, index) => (
          <li
            key={item.id}
            className={`${index === selected ? "is-selected" : ""} ${index === over ? "is-over" : ""}`}
            draggable={!!onMove}
            onDragStart={(event) => {
              dragged.current = index;
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", item.label);
            }}
            onDragOver={(event) => {
              if (dragged.current === null) return;
              event.preventDefault();
              setOver(index);
            }}
            onDragEnd={() => {
              dragged.current = null;
              setOver(null);
            }}
            onDrop={(event) => {
              if (dragged.current === null) return;
              event.preventDefault();
              onMove?.(dragged.current, index);
              onSelect?.(index);
              dragged.current = null;
              setOver(null);
            }}
          >
            <button
              type="button"
              aria-pressed={index === selected}
              aria-label={`${index + 1} of ${items.length}: ${item.label}${item.note ? `, ${item.note}` : ""}`}
              onClick={() => onSelect?.(index)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (step) {
                  event.preventDefault();
                  const to = index + (getComputedStyle(event.currentTarget).direction === "rtl" ? -step : step);
                  if (to < 0 || to >= items.length) return;
                  if (event.ctrlKey || event.metaKey) onMove?.(index, to);
                  focus(to);
                } else if (event.key === "Delete" && onRemove) {
                  event.preventDefault();
                  onRemove(index);
                }
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
              <img src={item.thumb} alt="" draggable={false} />
              <span>{item.note ?? index + 1}</span>
            </button>
          </li>
        ))}
        {children && <li className="gd-strip-extra">{children}</li>}
      </ol>
      {active && selected !== undefined && (
        <BesideUndo>
          {onRemove && (
            <button type="button" className="gd-delete" aria-label={`Delete ${active.label}`} title="Delete" onClick={() => onRemove(selected)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
              </svg>
            </button>
          )}
          {onDuplicate && (
            <button type="button" aria-label={`Duplicate ${active.label}`} title="Duplicate" onClick={() => onDuplicate(selected)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 9h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM5 15a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1M14.5 12v5M12 14.5h5" />
              </svg>
            </button>
          )}
        </BesideUndo>
      )}
    </div>
  );
}
