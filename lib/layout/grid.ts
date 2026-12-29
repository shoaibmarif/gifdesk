export interface GridSpec {
  columns: number;
  rows: number;
  tileW: number;
  tileH: number;
  /** Pixels of the picture dropped between neighbouring tiles, hidden behind the profile's gaps. */
  gutter: number;
  /** Grid tiles are posted last to first; carousel slides go in reading order. */
  order: "grid" | "carousel";
}

export interface Tile {
  column: number;
  row: number;
  x: number;
  y: number;
  /** 1 is uploaded first. */
  post: number;
  /** File name without extension. */
  name: string;
}

export const gridSize = ({ columns, rows, tileW, tileH, gutter }: GridSpec) => ({
  width: columns * tileW + (columns - 1) * gutter,
  height: rows * tileH + (rows - 1) * gutter,
});

function tileName(post: number, count: number, order: GridSpec["order"]) {
  const number = String(post).padStart(2, "0");
  if (order === "carousel") return `${number}-slide`;
  if (post === 1) return `${number}-post-first`;
  return post === count ? `${number}-post-last` : `${number}-post-next`;
}

/** Tiles in upload order, so names sort the way they are posted. */
export function gridTiles(spec: GridSpec): Tile[] {
  const count = spec.columns * spec.rows;
  return Array.from({ length: count }, (_, i) => {
    const place = spec.order === "grid" ? count - 1 - i : i;
    const column = place % spec.columns;
    const row = Math.floor(place / spec.columns);
    return {
      column,
      row,
      x: column * (spec.tileW + spec.gutter),
      y: row * (spec.tileH + spec.gutter),
      post: i + 1,
      name: tileName(i + 1, count, spec.order),
    };
  });
}

/** The centred part of a tile that a thumbnail of another shape (width / height) keeps. */
export function thumbCrop(tileW: number, tileH: number, ratio: number) {
  const width = Math.min(tileW, tileH * ratio);
  const height = Math.min(tileH, tileW / ratio);
  return { x: (tileW - width) / 2, y: (tileH - height) / 2, width, height };
}
