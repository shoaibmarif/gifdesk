/** A nested split. `null` is a photo cell; cells are numbered in the order they are visited. */
export type Split = { dir: "row" | "col"; weights: number[]; items: (Split | null)[] };
export type LayoutRect = { x: number; y: number; w: number; h: number };
export type Divider = { path: number[]; index: number; dir: "row" | "col"; rect: LayoutRect; span: number };
export type Template = { id: string; name: string; count: number; tree: Split };

type Item = Split | null;
const row = (items: Item[], weights?: number[]): Split => ({ dir: "row", items, weights: weights ?? items.map(() => 1) });
const col = (items: Item[], weights?: number[]): Split => ({ dir: "col", items, weights: weights ?? items.map(() => 1) });
const cells = (n: number): null[] => Array<null>(n).fill(null);
const grid = (columns: number, rows: number) => col(Array.from({ length: rows }, () => row(cells(columns))));
const rows = (...counts: number[]) => col(counts.map((n) => row(cells(n))));
const cols = (...counts: number[]) => row(counts.map((n) => col(cells(n))));

/** The first entry for each count is the automatic layout for that many photos. */
const SOURCE: [string, Split][] = [
  ["Single", row([null])],
  ["Side by side", grid(2, 1)],
  ["Stacked", grid(1, 2)],
  ["Wide left", row([null, null], [2, 1])],
  ["Tall top", col([null, null], [2, 1])],
  ["Large and two stacked", row([null, col(cells(2))], [2, 1])],
  ["Three columns", grid(3, 1)],
  ["Three rows", grid(1, 3)],
  ["Large on top", col([null, row(cells(2))], [2, 1])],
  ["Two over one", rows(2, 1)],
  ["Two by two", grid(2, 2)],
  ["Large and three stacked", row([null, col(cells(3))], [2, 1])],
  ["Large over three", col([null, row(cells(3))], [2, 1])],
  ["Four columns", grid(4, 1)],
  ["Four rows", grid(1, 4)],
  ["Offset blocks", row([col([null, null], [3, 2]), col([null, null], [2, 3])])],
  ["Two over three", rows(2, 3)],
  ["Large and four", row([null, grid(2, 2)])],
  ["Large over four", col([null, row(cells(4))], [2, 1])],
  ["Three over two", rows(3, 2)],
  ["Centre feature", row([col(cells(2)), null, col(cells(2))], [1, 2, 1])],
  ["Three by two", grid(3, 2)],
  ["Two by three", grid(2, 3)],
  ["Large and five", col([row([null, col(cells(2))], [2, 1]), row(cells(3))], [2, 1])],
  ["One, two, three", rows(1, 2, 3)],
  ["Uneven columns", cols(2, 1, 3)],
  ["Two, three, two", rows(2, 3, 2)],
  ["Large and six", row([null, grid(2, 3)])],
  ["Three, one, three", rows(3, 1, 3)],
  ["Two, three, two columns", cols(2, 3, 2)],
  ["Four by two", grid(4, 2)],
  ["Two by four", grid(2, 4)],
  ["Three, two, three", rows(3, 2, 3)],
  ["Large and seven", col([row([null, col(cells(3))], [3, 1]), row(cells(4))], [3, 1])],
  ["Three by three", grid(3, 3)],
  ["Two, three, four", rows(2, 3, 4)],
  ["Large and eight", row([null, grid(2, 4)])],
  ["Four, one, four", rows(4, 1, 4)],
  ["Centre feature of nine", row([col(cells(4)), null, col(cells(4))], [1, 2, 1])],
];

export function countCells(tree: Split): number {
  return tree.items.reduce<number>((sum, item) => sum + (item ? countCells(item) : 1), 0);
}

export const TEMPLATES: Template[] = SOURCE.map(([name, tree]) => ({
  id: name.toLowerCase().replace(/[^a-z]+/g, "-"),
  name,
  count: countCells(tree),
  tree,
}));

/** Automatic layout for any number of photos: a listed template up to 9, then a near-square grid. */
export function autoTemplate(count: number): Template {
  const n = Math.max(1, Math.floor(count));
  const listed = TEMPLATES.find((template) => template.count === n);
  if (listed) return listed;
  const across = Math.ceil(Math.sqrt(n));
  const counts: number[] = [];
  for (let left = n; left > 0; left -= across) counts.push(Math.min(across, left));
  return { id: `auto-${n}`, name: `${n} photos`, count: n, tree: rows(...counts) };
}

export function templateById(id: string, count: number): Template {
  return TEMPLATES.find((template) => template.id === id) ?? autoTemplate(count);
}

/**
 * Whole-pixel cell rectangles. Edges come from cumulative rounding, so neighbours never leave a
 * seam or overlap whatever the canvas size.
 */
export function layoutRects(tree: Split, width: number, height: number, gap: number, border: number) {
  const out: LayoutRect[] = [];
  const dividers: Divider[] = [];
  const visit = (node: Split, rect: LayoutRect, path: number[]) => {
    const across = node.dir === "row";
    const start = across ? rect.x : rect.y;
    const size = across ? rect.w : rect.h;
    const space = Math.max(0, size - gap * (node.items.length - 1));
    const total = node.weights.reduce((sum, weight) => sum + weight, 0);
    let before = 0;
    node.items.forEach((item, i) => {
      const from = start + Math.round((space * before) / total) + i * gap;
      before += node.weights[i]!;
      const to = start + Math.round((space * before) / total) + i * gap;
      const box = across
        ? { x: from, y: rect.y, w: to - from, h: rect.h }
        : { x: rect.x, y: from, w: rect.w, h: to - from };
      if (item) visit(item, box, [...path, i]);
      else out.push(box);
      if (i < node.items.length - 1) {
        dividers.push({
          path,
          index: i,
          dir: node.dir,
          span: space,
          rect: across ? { x: to, y: rect.y, w: gap, h: rect.h } : { x: rect.x, y: to, w: rect.w, h: gap },
        });
      }
    });
  };
  visit(tree, { x: border, y: border, w: Math.max(0, width - 2 * border), h: Math.max(0, height - 2 * border) }, []);
  return { cells: out, dividers };
}

/** Moves one divider by a fraction of its split, keeping both sides at least 8% wide. */
export function moveDivider(tree: Split, path: number[], index: number, fraction: number): Split {
  if (path.length) {
    const [head, ...rest] = path;
    return { ...tree, items: tree.items.map((item, i) => (i === head && item ? moveDivider(item, rest, index, fraction) : item)) };
  }
  const total = tree.weights.reduce((sum, weight) => sum + weight, 0);
  const a = tree.weights[index]!;
  const b = tree.weights[index + 1]!;
  const least = Math.min(total * 0.08, a, b);
  const delta = Math.max(least - a, Math.min(b - least, fraction * total));
  return { ...tree, weights: tree.weights.map((w, i) => (i === index ? a + delta : i === index + 1 ? b - delta : w)) };
}

export type Placement = { zoom: number; panX: number; panY: number; rotate: 0 | 90 | 180 | 270; flip: boolean };
export const PLACED: Placement = { zoom: 1, panX: 0, panY: 0, rotate: 0, flip: false };

/** Cover fit: drawn size (after rotation), top-left offset inside the cell, and the free slack. */
export function coverFit(imageW: number, imageH: number, cell: { w: number; h: number }, placed: Placement) {
  const turned = placed.rotate % 180 !== 0;
  const iw = turned ? imageH : imageW;
  const ih = turned ? imageW : imageH;
  const scale = Math.max(cell.w / iw, cell.h / ih) * Math.max(1, placed.zoom);
  const w = iw * scale;
  const h = ih * scale;
  const slackX = (w - cell.w) / 2;
  const slackY = (h - cell.h) / 2;
  return { scale, w, h, slackX, slackY, x: -slackX + placed.panX * slackX, y: -slackY + placed.panY * slackY };
}

export const snap = (value: number, step = 8) => Math.round(value / step) * step;
