/** Frame-time planning shared by Video to GIF and GIF Maker. Delays are in centiseconds, times in seconds. */

export const MAX_CLIP_SECONDS = 30;
export const MIN_CLIP_SECONDS = 0.1;
/** GIF players turn anything below 2 cs into 10 cs. */
export const MIN_DELAY = 2;
export const MAX_DELAY = 1000;

export const clampDelay = (cs: number) => Math.min(MAX_DELAY, Math.max(MIN_DELAY, Math.round(cs)));

export interface Trim {
  start: number;
  end: number;
}

const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

/** Moves one end of the selection. The other end is pushed along when they would cross or the clip gets too long. */
export function moveTrim(trim: Trim, edge: "start" | "end", value: number, duration: number): Trim {
  const last = Math.max(MIN_CLIP_SECONDS, Math.floor(duration * 10 + 1e-6) / 10);
  const length = Math.min(MAX_CLIP_SECONDS, Math.max(MIN_CLIP_SECONDS, trim.end - trim.start));
  let { start, end } = trim;
  if (edge === "start") {
    start = Math.min(last - MIN_CLIP_SECONDS, Math.max(0, value));
    if (end < start + MIN_CLIP_SECONDS - 1e-6) end = start + length;
    end = Math.min(last, end, start + MAX_CLIP_SECONDS);
  } else {
    end = Math.max(MIN_CLIP_SECONDS, Math.min(last, value));
    if (end < start + MIN_CLIP_SECONDS - 1e-6) start = end - length;
    start = Math.max(0, start, end - MAX_CLIP_SECONDS);
  }
  return { start: tenth(start), end: tenth(end) };
}

/** Plays forward, then back, without showing the first and last frame twice in a row. */
export const boomerangOf = <T>(items: readonly T[]): T[] => [...items, ...items.slice(1, -1).reverse()];

export interface ClipOptions extends Trim {
  fps: number;
  /** 2 plays twice as fast: fewer frames are read, the frame rate stays the same. */
  speed: number;
  reverse: boolean;
  boomerang: boolean;
  /** Delay per frame from the start; null keeps the normal delay. */
  delays?: readonly (number | null)[];
}

export interface ClipFrame {
  time: number;
  delay: number;
}

export function planClip({ start, end, fps, speed, reverse, boomerang, delays = [] }: ClipOptions): ClipFrame[] {
  const count = Math.max(0, Math.ceil(((end - start) * fps) / speed - 1e-6));
  let times = Array.from({ length: count }, (_, i) => start + (i * speed) / fps);
  if (reverse) times.reverse();
  if (boomerang) times = boomerangOf(times);
  // GIF delays are whole centiseconds. Rounding the running total keeps the clip at its real length.
  const at = (i: number) => Math.round((i * 100) / fps);
  return times.map((time, i) => ({ time, delay: clampDelay(delays[i] ?? at(i + 1) - at(i)) }));
}

/** Reads "0.1, 0.5, , 1" (seconds) as delays; an empty entry is null. Returns null when a value is not usable. */
export function parseDelays(text: string): (number | null)[] | null {
  if (!text.trim()) return [];
  const list = text.split(",").map((part) => (part.trim() === "" ? null : Number(part) * 100));
  return list.every((cs) => cs === null || (cs >= MIN_DELAY - 1e-6 && cs <= MAX_DELAY + 1e-6)) ? list : null;
}

export interface FadeStep {
  /** Frame shown, or faded from. */
  frame: number;
  /** Frame faded to, with its share from 0 to 1. A mix of 0 is the plain frame. */
  next: number;
  mix: number;
  delay: number;
}

export const FADE_DELAY = 5;

/** Adds `steps` in-between frames after every frame. With `wrap` the last frame also fades into the first. */
export function planFades(delays: readonly number[], steps: number, wrap: boolean): FadeStep[] {
  return delays.flatMap((delay, frame) => {
    const next = (frame + 1) % delays.length;
    const fades = delays.length > 1 && (next !== 0 || wrap) ? steps : 0;
    return [
      { frame, next: frame, mix: 0, delay },
      ...Array.from({ length: fades }, (_, i) => ({ frame, next, mix: (i + 1) / (fades + 1), delay: FADE_DELAY })),
    ];
  });
}

/** Whether frame `index` (from 0) lies in a range counted from 1. The ends may be given in either order. */
export const inRange = (index: number, from: number, to: number) =>
  index + 1 >= Math.min(from, to) && index + 1 <= Math.max(from, to);

export const totalSeconds = (frames: readonly { delay: number }[]) => frames.reduce((sum, frame) => sum + frame.delay, 0) / 100;
