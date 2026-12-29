export type FitMode = "fit" | "crop";
interface Size {
  width: number;
  height: number;
}

/**
 * Shared frame for two pictures. Both are set to the narrower width, then the frame takes the
 * taller height (fit, empty bands) or the shorter one (crop to what both show).
 */
export function commonFrame(a: Size, b: Size, mode: FitMode): Size {
  const width = Math.min(a.width, b.width);
  const heights = [a, b].map((size) => (size.height * width) / size.width);
  return { width, height: Math.max(1, Math.round(mode === "fit" ? Math.max(...heights) : Math.min(...heights))) };
}

export const EASINGS = {
  smooth: (t: number) => t * t * (3 - 2 * t),
  linear: (t: number) => t,
  late: (t: number) => t * t * t,
};
export type Easing = keyof typeof EASINGS;

/** How long the first and last picture stay still, on top of the sweep time. */
export const HOLD_MS = 500;

/** `reveal` is how much of the second picture shows, 0 to 1. */
export function sweepFrames(mode: "sweep" | "flash", seconds: number, easing: Easing, frameMs: number) {
  if (mode === "flash") return [0, 1].map((reveal) => ({ reveal, ms: seconds * 500 }));
  const count = Math.max(2, Math.round((seconds * 1000) / frameMs));
  return Array.from({ length: count }, (_, k) => ({
    reveal: EASINGS[easing](k / (count - 1)),
    ms: frameMs + (k === 0 || k === count - 1 ? HOLD_MS : 0),
  }));
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The address as typed when a web page can load it (http, https or relative), otherwise null. */
export function imageAddress(text: string): string | null {
  const address = text.trim();
  if (!address) return null;
  try {
    return /^https?:$/.test(new URL(address, "https://example.com/").protocol) ? address : null;
  } catch {
    return null;
  }
}

export interface EmbedOptions {
  before: string;
  after: string;
  /** Empty strings leave the labels out. */
  labels: [string, string];
  labelsAtTop: boolean;
  vertical: boolean;
  color: string;
  lineWidth: number;
  round: boolean;
  start: number;
  width: number;
  height: number;
  mode: FitMode;
}

/** Slider for someone else's page. User text only ever lands in escaped attributes and text, never in the style block. */
export function embedSnippet(o: EmbedOptions): string {
  const [before, after] = [o.before, o.after].map((text) => {
    const address = imageAddress(text);
    if (!address) throw new Error("Image addresses must start with https:// or be a path on your own site.");
    return escapeHtml(address);
  });
  const [first, second] = o.labels.map((label) => escapeHtml(label.trim()));
  const names = [first || "Before", second || "After"];
  const color = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : "#ffffff";
  const near = o.labelsAtTop ? "top" : "bottom";
  const spots = o.vertical ? [`${near}:3%;left:3%`, `${near}:3%;right:3%`] : ["top:3%;left:3%", "bottom:3%;left:3%"];
  const clip = o.vertical ? "0 calc(100% - var(--p)) 0 0" : "0 0 calc(100% - var(--p)) 0";
  const rest = o.vertical ? "0 0 0 var(--p)" : "var(--p) 0 0 0";
  const line = o.vertical
    ? `top:0;bottom:0;left:var(--p);width:${o.lineWidth}px;transform:translateX(-50%)`
    : `left:0;right:0;top:var(--p);height:${o.lineWidth}px;transform:translateY(-50%)`;
  const knob = o.round ? "width:40px;height:40px;border-radius:50%" : o.vertical ? "width:14px;height:56px;border-radius:7px" : "width:56px;height:14px;border-radius:7px";
  const side = (index: 0 | 1) => {
    const label = o.labels[index].trim() ? `<b dir="auto" style="${spots[index]}">${names[index]}</b>` : "";
    return `  <div style="clip-path:inset(${index ? rest : clip})"><img src="${index ? after : before}" alt="${names[index]}">${label}</div>`;
  };
  return [
    `<div class="ba-slider" dir="ltr" style="--p:${o.start}%;max-width:${o.width}px;aspect-ratio:${o.width}/${o.height}">`,
    side(0),
    side(1),
    `  <i style="${line};background:${color}"><i style="top:50%;left:50%;transform:translate(-50%,-50%);${knob};background:${color}"></i></i>`,
    `  <input type="range" min="0" max="100" value="${o.start}" aria-label="Compare ${names[0]} and ${names[1]}" oninput="this.parentNode.style.setProperty('--p',this.value+'%')"${o.vertical ? "" : ' style="writing-mode:vertical-lr;cursor:ns-resize"'}>`,
    "</div>",
    "<style>",
    ".ba-slider{position:relative;width:100%;overflow:hidden}",
    ".ba-slider div,.ba-slider i,.ba-slider b{position:absolute}",
    ".ba-slider div{inset:0}",
    `.ba-slider img{display:block;width:100%;height:100%;max-width:none;margin:0;object-fit:${o.mode === "fit" ? "contain" : "cover"}}`,
    ".ba-slider b{padding:4px 10px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font:600 14px/1.4 sans-serif}",
    ".ba-slider input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}",
    ".ba-slider:focus-within{outline:3px solid #2563eb;outline-offset:2px}",
    "</style>",
  ].join("\n");
}
