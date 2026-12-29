import { layoutRects, PLACED, TEMPLATES, countCells, autoTemplate, type LayoutRect, type Placement, type Split } from "./layout.ts";

export const MAX_PHOTOS = 20;
export type Cell = { id: string; image: string | null; placed: Placement; border: string };
export type CollageBackground = { type: "solid" | "gradient" | "blur"; color: string; color2: string; angle: number };
export type CollageDoc = {
  /** Can be longer than the layout: photos that do not fit wait here instead of being lost. */
  cells: Cell[];
  tree: Split;
  templateId: string;
  /** Freeform positions as fractions of the canvas; null means the grid layout is used. */
  free: LayoutRect[] | null;
  /** True once a layout was chosen by hand, so new photos keep it. */
  picked: boolean;
  width: number;
  height: number;
  gap: number;
  border: number;
  radius: number;
  bg: CollageBackground;
  caption: { text: string; size: number; pos: "top" | "bottom"; color: string };
  shadow: number;
  cellBorder: number;
};

let serial = 0;
export const newCell = (image: string | null = null): Cell => ({ id: `c${Date.now().toString(36)}${serial++}`, image, placed: PLACED, border: "#241a20" });

export function newCollage(): CollageDoc {
  const start = autoTemplate(4);
  return {
    cells: [],
    tree: start.tree,
    templateId: start.id,
    free: null,
    picked: false,
    width: 1080,
    height: 1080,
    gap: 8,
    border: 8,
    radius: 0,
    bg: { type: "solid", color: "#e5e5e5", color2: "#ff4f79", angle: 135 },
    caption: { text: "", size: 48, pos: "bottom", color: "#241a20" },
    shadow: 0,
    cellBorder: 0,
  };
}

/** Where every cell and divider sits, leaving room for the caption line. */
export function collageRects(doc: CollageDoc) {
  if (doc.free) {
    const cells = doc.free.map((r) => ({
      x: Math.round(r.x * doc.width),
      y: Math.round(r.y * doc.height),
      w: Math.max(1, Math.round(r.w * doc.width)),
      h: Math.max(1, Math.round(r.h * doc.height)),
    }));
    return { cells, dividers: [] };
  }
  const bar = captionHeight(doc);
  const top = doc.caption.pos === "top" ? bar : 0;
  const { cells, dividers } = layoutRects(doc.tree, doc.width, Math.max(1, doc.height - bar), doc.gap, doc.border);
  const down = <T extends { y: number }>(rect: T): T => ({ ...rect, y: rect.y + top });
  return { cells: cells.map(down), dividers: dividers.map((d) => ({ ...d, rect: down(d.rect) })) };
}

export const captionHeight = (doc: CollageDoc) => (doc.caption.text.trim() ? Math.round(doc.caption.size * 1.8) : 0);

/** Puts new photos in empty cells first, then grows the layout. Extra photos past 20 are left out. */
export function addPhotos(doc: CollageDoc, ids: string[], isSample: (id: string) => boolean, at?: number): CollageDoc {
  let cells = doc.cells.map((cell) => (cell.image && isSample(cell.image) ? { ...cell, image: null, placed: PLACED } : cell));
  const wasSamples = doc.cells.some((cell) => cell.image && isSample(cell.image));
  const queue = [...ids];
  if (at !== undefined && cells[at] && queue.length) cells[at] = { ...cells[at], image: queue.shift() ?? null, placed: PLACED };
  if (wasSamples && !doc.picked && at === undefined) cells = cells.filter((cell) => cell.image);
  cells = cells.map((cell) => (cell.image || !queue.length ? cell : { ...cell, image: queue.shift() ?? null }));
  const slots = doc.free ? doc.free.length : countCells(doc.tree);
  cells = [...cells, ...queue.map((id) => newCell(id))].slice(0, MAX_PHOTOS);
  const count = Math.max(1, cells.length);
  if (doc.free) {
    const extra = Array.from({ length: Math.max(0, count - slots) }, (_, i) => ({ x: 0.05 + (i % 6) * 0.08, y: 0.05 + (i % 6) * 0.08, w: 0.35, h: 0.35 }));
    return { ...doc, cells, free: [...doc.free, ...extra] };
  }
  if (count === slots) return { ...doc, cells };
  if (count < slots && doc.picked) return { ...doc, cells: pad(cells, slots) };
  const auto = autoTemplate(count);
  return { ...doc, cells, tree: auto.tree, templateId: auto.id };
}

export const pad = (cells: Cell[], count: number): Cell[] => [...cells, ...Array.from({ length: Math.max(0, count - cells.length) }, () => newCell())];

/* ---------- Project files ---------- */

export type ProjectImage = { id: string; name: string; data: string };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const hex = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);

function readTree(v: unknown, depth = 0): Split | null {
  if (!isObject(v) || depth > 4 || (v.dir !== "row" && v.dir !== "col") || !Array.isArray(v.items) || !Array.isArray(v.weights)) return null;
  if (!v.items.length || v.items.length > MAX_PHOTOS || v.items.length !== v.weights.length) return null;
  const items: (Split | null)[] = [];
  for (const item of v.items) {
    const child = item === null ? null : readTree(item, depth + 1);
    if (item !== null && !child) return null;
    items.push(child);
  }
  return { dir: v.dir, items, weights: v.weights.map((w) => num(w, 0.01, 1000, 1)) };
}

/** Reads a saved project. Every value is checked and clamped because the file can come from anywhere. */
export function parseProject(text: string): { doc: CollageDoc; images: ProjectImage[] } {
  const bad = () => new Error("This is not a collage project saved by this tool.");
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw bad();
  }
  if (!isObject(file) || file.app !== "gifdesk-collage" || !isObject(file.doc)) throw bad();
  const raw = file.doc;
  const tree = readTree(raw.tree);
  if (!tree || countCells(tree) > MAX_PHOTOS || !Array.isArray(raw.cells)) throw bad();
  const base = newCollage();
  const images: ProjectImage[] = (Array.isArray(file.images) ? file.images : [])
    .filter(isObject)
    .slice(0, MAX_PHOTOS)
    .flatMap((image) =>
      typeof image.id === "string" && typeof image.data === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(image.data)
        ? [{ id: image.id, name: String(image.name ?? "photo").slice(0, 200), data: image.data }]
        : [],
    );
  const known = new Set(images.map((image) => image.id));
  const cells = raw.cells.filter(isObject).slice(0, MAX_PHOTOS).map((cell): Cell => {
    const placed = isObject(cell.placed) ? cell.placed : {};
    const rotate = placed.rotate === 90 || placed.rotate === 180 || placed.rotate === 270 ? placed.rotate : 0;
    return {
      ...newCell(typeof cell.image === "string" && known.has(cell.image) ? cell.image : null),
      placed: { zoom: num(placed.zoom, 1, 4, 1), panX: num(placed.panX, -1, 1, 0), panY: num(placed.panY, -1, 1, 0), rotate, flip: placed.flip === true },
      border: hex(cell.border, "#241a20"),
    };
  });
  const free = Array.isArray(raw.free)
    ? raw.free.filter(isObject).slice(0, MAX_PHOTOS).map((r) => ({ x: num(r.x, -1, 1, 0), y: num(r.y, -1, 1, 0), w: num(r.w, 0.02, 2, 0.3), h: num(r.h, 0.02, 2, 0.3) }))
    : null;
  const bg = isObject(raw.bg) ? raw.bg : {};
  const caption = isObject(raw.caption) ? raw.caption : {};
  return {
    images,
    doc: {
      cells: pad(cells, free ? free.length : countCells(tree)),
      tree,
      templateId: TEMPLATES.some((t) => t.id === raw.templateId) ? String(raw.templateId) : "saved",
      free,
      picked: true,
      width: Math.round(num(raw.width, 100, 8000, 1080)),
      height: Math.round(num(raw.height, 100, 8000, 1080)),
      gap: Math.round(num(raw.gap, 0, 80, 8)),
      border: Math.round(num(raw.border, 0, 120, 8)),
      radius: Math.round(num(raw.radius, 0, 60, 0)),
      bg: {
        type: bg.type === "gradient" || bg.type === "blur" ? bg.type : "solid",
        color: hex(bg.color, base.bg.color),
        color2: hex(bg.color2, base.bg.color2),
        angle: num(bg.angle, 0, 360, 135),
      },
      caption: {
        text: typeof caption.text === "string" ? caption.text.slice(0, 80) : "",
        size: Math.round(num(caption.size, 24, 96, 48)),
        pos: caption.pos === "top" ? "top" : "bottom",
        color: hex(caption.color, "#241a20"),
      },
      shadow: Math.round(num(raw.shadow, 0, 24, 0)),
      cellBorder: Math.round(num(raw.cellBorder, 0, 24, 0)),
    },
  };
}
