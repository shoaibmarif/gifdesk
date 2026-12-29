"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { context2d } from "../../lib/export/canvas.ts";
import type { Gif } from "../../lib/gif/decode.ts";
import { framePlayer } from "../../lib/gif/frames.ts";
import "./gif-tools.css";

export interface PlayerItem {
  label: string;
  note: ReactNode;
  gif: Gif;
  /** Where this one starts inside the first one, when frames were cut from the start. */
  startMs?: number;
}

export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays GIFs side by side on one clock. Memoise `items`: a new array restarts the readers. */
export function GifPlayers({ items, background }: { items: PlayerItem[]; background?: string }) {
  const [playing, setPlaying] = useState(() => !prefersStill());
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const slider = useRef<HTMLInputElement>(null);
  const clock = useRef(0);
  const show = useRef<(ms: number) => void>(() => {});

  useEffect(() => {
    const players = items.map(({ gif, startMs = 0 }) => ({ gif, startMs, reader: framePlayer(gif) }));
    const total = players[0]?.reader.total ?? 1;
    show.current = (ms) => {
      clock.current = ms % total;
      if (slider.current) {
        slider.current.value = String((clock.current / total) * 100);
        slider.current.style.setProperty("--p", String(clock.current / total));
      }
      players.forEach(({ gif, startMs, reader }, i) => {
        const canvas = canvases.current[i];
        const pixels = reader.at(Math.min(reader.total - 1, Math.max(0, clock.current - startMs)));
        if (canvas && pixels) context2d(canvas).putImageData(new ImageData(pixels, gif.width, gif.height), 0, 0);
      });
    };
    show.current(clock.current);
    if (!playing) return;
    let last = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      show.current(clock.current + Math.max(0, now - last));
      last = now;
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [items, playing]);

  const total = items[0] ? framePlayer(items[0].gif).total : 1;
  return (
    <div className="gt-players">
      <div className="gt-pair">
        {items.map((item, i) => (
          <figure key={item.label}>
            <canvas
              ref={(node) => {
                canvases.current[i] = node;
              }}
              className={`gt-picture ${background ? "" : "gd-checker"}`}
              style={background ? { background } : undefined}
              width={item.gif.width}
              height={item.gif.height}
              role="img"
              aria-label={`${item.label} preview`}
            />
            <figcaption>
              <strong>{item.label}</strong> {item.note}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="gt-controls">
        <button type="button" className="gd-mini" onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
        <input
          ref={slider}
          className="tk-range"
          type="range"
          min={0}
          max={100}
          step="any"
          defaultValue={0}
          aria-label="Position in the animation"
          onChange={(event) => {
            setPlaying(false);
            show.current((Number(event.target.value) / 100) * total * 0.9999);
          }}
        />
      </div>
    </div>
  );
}
