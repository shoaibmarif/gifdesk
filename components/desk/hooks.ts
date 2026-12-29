"use client";

import { useCallback, useState } from "react";

interface Timeline<T> {
  past: T[];
  now: T;
  future: T[];
  tag: string;
  at: number;
}

/**
 * State with undo and redo. Changes that share a `tag` within 700 ms count as one step, so a
 * slider drag is undone in one go.
 */
export function useUndoable<T>(initial: T | (() => T), limit = 50) {
  const [line, setLine] = useState<Timeline<T>>(() => ({
    past: [],
    now: typeof initial === "function" ? (initial as () => T)() : initial,
    future: [],
    tag: "",
    at: 0,
  }));
  const set = useCallback(
    (next: T | ((now: T) => T), tag = "") => {
      const at = Date.now();
      setLine((old) => {
        const now = typeof next === "function" ? (next as (now: T) => T)(old.now) : next;
        if (now === old.now) return old;
        const merge = tag !== "" && tag === old.tag && at - old.at < 700;
        return { past: merge ? old.past : [...old.past, old.now].slice(-limit), now, future: [], tag, at };
      });
    },
    [limit],
  );
  const undo = useCallback(
    () =>
      setLine((old) =>
        old.past.length
          ? { past: old.past.slice(0, -1), now: old.past.at(-1) as T, future: [old.now, ...old.future], tag: "", at: 0 }
          : old,
      ),
    [],
  );
  const redo = useCallback(
    () =>
      setLine((old) =>
        old.future.length
          ? { past: [...old.past, old.now], now: old.future[0] as T, future: old.future.slice(1), tag: "", at: 0 }
          : old,
      ),
    [],
  );
  return { value: line.now, set, undo, redo, canUndo: line.past.length > 0, canRedo: line.future.length > 0 };
}

/** Array helper shared by the film strips. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || to < 0 || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
