import { context2d, makeCanvas, paintBackground, roundedRect, safeScale, type Rect } from "../export/canvas.ts";
import { graphemes } from "../graphemes.ts";
import type { CodeSettings } from "./settings.ts";
import { THEMES } from "./themes.ts";
import { detectLanguage, tokenize, type Token, type TokenType } from "./tokenize.ts";

export const FONT = 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace';
const TITLE_FONT = "system-ui, sans-serif";
const DOTS = ["#ff5f7e", "#ffc145", "#3ecf8e"];
const DOT = 6;
const INSET = 20;
const RADIUS = 12;
const SHADOW = { y: 14, blur: 32, color: "#1a0f16", opacity: 0.35 };

/** "2, 4-6" to line numbers. Parts that make no sense are returned so the user can be told. */
export function parseRanges(text: string, last: number): { lines: Set<number>; wrong: string[] } {
  const lines = new Set<number>();
  const wrong: string[] = [];
  for (const part of text.split(/[,\s]+(?![\s-])(?<!-\s*)/).map((piece) => piece.trim()).filter(Boolean)) {
    const [, from, to = from] = /^(\d{1,6})(?:\s*-\s*(\d{1,6}))?$/.exec(part) ?? [];
    if (!from || +from < 1 || +to < +from || +from > last) wrong.push(part);
    else for (let line = +from; line <= Math.min(+to, last); line++) lines.add(line);
  }
  return { lines, wrong };
}

export interface Row {
  line: number;
  /** False for the rest of a wrapped line, which gets no number of its own. */
  first: boolean;
  mark?: "highlight" | "add" | "remove";
  tokens: Token[];
}

/** Code to picture rows: colours, tabs, wrapping and marked lines. `from` and `to` pick a part (1-based, inclusive). */
export function codeRows(code: string, settings: CodeSettings, from = 1, to = Infinity): Row[] {
  const source = code.split("\n");
  const { lines: marked } = parseRanges(settings.highlight, source.length);
  // The + and - of a diff are not part of the language, so they are hidden from the tokenizer and put back after.
  const plain = settings.diff ? code.replace(/^[+-]/gm, " ") : code;
  const rows: Row[] = [];
  let line = 1;
  let cells: { type: TokenType; text: string }[] = [];
  const limit = settings.wrap ? settings.column : Infinity;
  const finish = () => {
    if (line < from || line > to) return;
    const sign = settings.diff ? source[line - 1][0] : "";
    const mark = sign === "+" ? "add" : sign === "-" ? "remove" : marked.has(line) ? "highlight" : undefined;
    if (mark && mark !== "highlight") cells[0] = { type: "plain", text: sign };
    let start = 0;
    do {
      let end = Math.min(cells.length, start + limit);
      if (end < cells.length && cells[end].text !== " ") {
        // Break after a space if there is one in the second half of the row, otherwise at the column.
        for (let at = end; at > start + limit / 2; at--)
          if (cells[at - 1].text === " ") {
            end = at;
            break;
          }
      }
      const tokens: Token[] = [];
      for (const cell of cells.slice(start, end)) {
        const last = tokens.at(-1);
        if (last?.type === cell.type) last.text += cell.text;
        else tokens.push({ ...cell });
      }
      rows.push({ line, first: start === 0, mark, tokens });
      start = end;
    } while (start < cells.length);
  };
  for (const token of tokenize(plain, settings.language === "auto" ? detectLanguage(plain) : settings.language)) {
    for (const [index, piece] of token.text.split("\n").entries()) {
      if (index) {
        finish();
        cells = [];
        line++;
      }
      for (const text of graphemes(piece)) {
        if (text === "\t") for (let stop = settings.tab - (cells.length % settings.tab); stop; stop--) cells.push({ type: token.type, text: " " });
        else cells.push({ type: token.type, text });
      }
    }
  }
  finish();
  return rows;
}

export interface Plan {
  width: number;
  height: number;
  card: Rect;
  lineHeight: number;
  /** Top of the first row. */
  top: number;
  codeX: number;
  numberX: number;
  rows: { row: Row; pieces: { text: string; x: number; color: string }[] }[];
  settings: CodeSettings;
}

/** Works out every position once, so the canvas and the SVG always agree. */
export function planCode(rows: Row[], settings: CodeSettings, measure: (text: string, font: string) => number): Plan {
  const { fontSize, padding, lineNumbers, title } = settings;
  const theme = THEMES[settings.theme];
  const font = `${fontSize}px ${FONT}`;
  const unit = measure("0", font);
  // eslint-disable-next-line no-control-regex -- ASCII in a monospace font is always one unit wide
  const widthOf = (text: string) => (/^[\x00-\x7f]*$/.test(text) ? text.length * unit : measure(text, font));
  const gutter = lineNumbers ? String(rows.at(-1)?.line ?? 1).length * unit + fontSize * 1.4 : 0;
  let widest = 0;
  const placed = rows.map((row) => {
    let x = 0;
    const pieces = row.tokens.map((token) => {
      const piece = { text: token.text, x, color: theme.tokens[token.type] };
      x += widthOf(token.text);
      return piece;
    });
    widest = Math.max(widest, x);
    return { row, pieces };
  });
  const titleWidth = title ? measure(title, `13px ${TITLE_FONT}`) + 2 * (INSET + 70) : 0;
  const cardWidth = Math.ceil(Math.max(INSET * 2 + gutter + widest, titleWidth, 260));
  const lineHeight = Math.round(fontSize * 1.55);
  const card = { x: padding, y: padding, width: cardWidth, height: 44 + rows.length * lineHeight + INSET };
  return {
    width: cardWidth + padding * 2,
    height: card.height + padding * 2,
    card,
    lineHeight,
    top: padding + 44,
    codeX: padding + INSET + gutter,
    numberX: padding + INSET + gutter - fontSize * 1.4,
    rows: placed,
    settings,
  };
}

export function drawCode(context: CanvasRenderingContext2D, plan: Plan) {
  const { settings, card, lineHeight, rows } = plan;
  const theme = THEMES[settings.theme];
  const { bgType, color, color2, angle } = settings;
  paintBackground(context, { type: bgType, color, color2, angle }, plan.width, plan.height);
  context.save();
  // Canvas shadows ignore the drawing scale, so it is applied by hand.
  const scale = context.getTransform().a;
  context.shadowColor = SHADOW.color + Math.round(SHADOW.opacity * 255).toString(16);
  context.shadowBlur = SHADOW.blur * scale;
  context.shadowOffsetY = SHADOW.y * scale;
  context.fillStyle = theme.background;
  roundedRect(context, card, RADIUS);
  context.fill();
  context.restore();
  context.save();
  context.direction = "ltr";
  context.textBaseline = "middle";
  DOTS.forEach((dot, index) => {
    context.fillStyle = dot;
    context.beginPath();
    context.arc(card.x + INSET + DOT + index * 20, card.y + 22, DOT, 0, Math.PI * 2);
    context.fill();
  });
  if (settings.title) {
    context.font = `13px ${TITLE_FONT}`;
    context.textAlign = "center";
    context.fillStyle = theme.muted;
    context.fillText(settings.title, card.x + card.width / 2, card.y + 22);
  }
  context.font = `${settings.fontSize}px ${FONT}`;
  rows.forEach(({ row, pieces }, index) => {
    const y = plan.top + index * lineHeight;
    if (row.mark) {
      context.fillStyle = theme[row.mark];
      context.fillRect(card.x, y, card.width, lineHeight);
    }
    if (settings.lineNumbers && row.first) {
      context.textAlign = "right";
      context.fillStyle = theme.muted;
      context.fillText(String(row.line), plan.numberX, y + lineHeight / 2);
    }
    context.textAlign = "left";
    // Each piece is drawn on its own, so right-to-left words in a comment never reorder the code around them.
    for (const piece of pieces) {
      context.fillStyle = piece.color;
      context.fillText(piece.text, plan.codeX + piece.x, y + lineHeight / 2);
    }
  });
  context.restore();
}

/** Makes the picture. A very large one is scaled down to what the browser can hold; `scale` tells what was used. */
export function renderCode(plan: Plan, wanted: number) {
  const scale = wanted * safeScale(plan.width * wanted, plan.height * wanted);
  const canvas = makeCanvas(plan.width * scale, plan.height * scale);
  const context = context2d(canvas);
  context.scale(scale, scale);
  drawCode(context, plan);
  return { canvas, scale };
}

/** Escapes text for SVG and drops the characters XML does not allow at all. */
export const escapeXml = (text: string) =>
  text
    // eslint-disable-next-line no-control-regex -- these are exactly the characters to remove
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "")
    .replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const n = (value: number) => Number(value.toFixed(2));

export function codeSvg(plan: Plan): string {
  const { settings, card, lineHeight, width, height } = plan;
  const theme = THEMES[settings.theme];
  const middle = settings.fontSize * 0.35;
  const box = `x="${n(card.x)}" y="${n(card.y)}" width="${n(card.width)}" height="${n(card.height)}" rx="${RADIUS}"`;
  const radians = (settings.angle * Math.PI) / 180;
  const reach = (Math.abs(Math.cos(radians)) * width + Math.abs(Math.sin(radians)) * height) / 2;
  const [dx, dy] = [Math.cos(radians) * reach, Math.sin(radians) * reach];
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">`,
    "<defs>",
    `<filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${SHADOW.y}" stdDeviation="${SHADOW.blur / 2}" flood-color="${SHADOW.color}" flood-opacity="${SHADOW.opacity}"/></filter>`,
    `<linearGradient id="back" gradientUnits="userSpaceOnUse" x1="${n(width / 2 - dx)}" y1="${n(height / 2 - dy)}" x2="${n(width / 2 + dx)}" y2="${n(height / 2 + dy)}"><stop stop-color="${escapeXml(settings.color)}"/><stop offset="1" stop-color="${escapeXml(settings.color2)}"/></linearGradient>`,
    "</defs>",
  ];
  if (settings.bgType !== "none")
    out.push(`<rect width="100%" height="100%" fill="${settings.bgType === "solid" ? escapeXml(settings.color) : "url(#back)"}"/>`);
  out.push(`<rect ${box} fill="${theme.background}" filter="url(#shadow)"/>`);
  DOTS.forEach((dot, index) => out.push(`<circle cx="${n(card.x + INSET + DOT + index * 20)}" cy="${n(card.y + 22)}" r="${DOT}" fill="${dot}"/>`));
  if (settings.title)
    out.push(
      `<text x="${n(card.x + card.width / 2)}" y="${n(card.y + 26.5)}" text-anchor="middle" font-family="${TITLE_FONT}" font-size="13" fill="${theme.muted}">${escapeXml(settings.title)}</text>`,
    );
  out.push(`<g font-family="${escapeXml(FONT)}" font-size="${settings.fontSize}">`);
  plan.rows.forEach(({ row, pieces }, index) => {
    const y = plan.top + index * lineHeight;
    if (row.mark) out.push(`<rect x="${n(card.x)}" y="${n(y)}" width="${n(card.width)}" height="${lineHeight}" fill="${theme[row.mark]}"/>`);
    const base = n(y + lineHeight / 2 + middle);
    if (settings.lineNumbers && row.first)
      out.push(`<text x="${n(plan.numberX)}" y="${base}" text-anchor="end" fill="${theme.muted}">${row.line}</text>`);
    if (pieces.length) {
      const spans = pieces.map((piece) => `<tspan fill="${piece.color}" style="unicode-bidi:isolate">${escapeXml(piece.text)}</tspan>`).join("");
      out.push(`<text x="${n(plan.codeX)}" y="${base}" xml:space="preserve" style="white-space:pre" direction="ltr">${spans}</text>`);
    }
  });
  out.push("</g></svg>");
  return out.join("\n");
}
