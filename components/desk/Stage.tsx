"use client";

import { useEffect, useRef, useState, type CanvasHTMLAttributes, type ReactNode } from "react";
import { context2d } from "../../lib/export/canvas.ts";

/** Pointer position in the picture's own units, whatever size it is shown at. */
export function pointIn(event: { clientX: number; clientY: number }, element: Element, width: number, height: number) {
  const box = element.getBoundingClientRect();
  return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height };
}

/**
 * Canvas preview that draws at screen resolution while `draw` works in document units
 * (0..width, 0..height). `children` sit on top; position them with percentages.
 */
export function Stage({
  width,
  height,
  draw,
  label,
  children,
  maxHeight = "68vh",
  ...canvasProps
}: {
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D) => void;
  label: string;
  children?: ReactNode;
  maxHeight?: string;
} & Omit<CanvasHTMLAttributes<HTMLCanvasElement>, "width" | "height" | "children">) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setShown(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!shown) return;
    const frame = requestAnimationFrame(() => {
      const element = canvas.current;
      if (!element) return;
      const scale = Math.min((shown * Math.min(2, devicePixelRatio || 1)) / width, 4096 / Math.max(width, height));
      element.width = Math.max(1, Math.round(width * scale));
      element.height = Math.max(1, Math.round(height * scale));
      const context = context2d(element);
      context.scale(element.width / width, element.height / height);
      draw(context);
    });
    return () => cancelAnimationFrame(frame);
  }, [draw, width, height, shown]);
  return (
    <div className="gd-stage" style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, calc(${maxHeight} * ${width / height}))` }}>
      <canvas ref={canvas} role="img" aria-label={label} {...canvasProps} />
      {children}
    </div>
  );
}
