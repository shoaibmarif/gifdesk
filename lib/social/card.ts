import { fitRect, isRtl, roundedRect, type Rect } from "../export/canvas.ts";
import { graphemes } from "../graphemes.ts";
import { cutLines, wrapLines } from "./wrap.ts";

export const LAYOUTS = { photo: "Photo post", text: "Text post", story: "Story frame", link: "Link preview" };
export type Layout = keyof typeof LAYOUTS;

export interface Post {
  layout: Layout;
  name: string;
  handle: string;
  time: string;
  caption: string;
  linkTitle: string;
  linkSite: string;
  likes: string;
  comments: string;
  dark: boolean;
  badge: boolean;
  /** Show the caption the way a feed does, cut after a few lines. */
  cut: boolean;
  watermark: boolean;
}

type Context = CanvasRenderingContext2D;
type Picture = { source: HTMLCanvasElement; width: number; height: number };

export const WIDTH = 1080;
const EDGE = 48;
const INNER = WIDTH - EDGE * 2;
const FONT = 'system-ui, "Segoe UI", "Noto Naskh Arabic", "Noto Nastaliq Urdu", sans-serif';
const MORE = "more";
const DOTS = "... ";
/** Lines a feed shows before it cuts. Typical values for planning, not the rule of any one app. */
export const CUT_AFTER: Record<Layout, number> = { photo: 2, link: 3, text: 6, story: 3 };
/** Lines drawn when cutting is off, so thousands of empty lines cannot make an endless picture. */
const MOST_LINES: Record<Layout, number> = { photo: 120, link: 120, text: 120, story: 14 };

const LIGHT = { card: "#ffffff", ink: "#241a20", muted: "#635b66", line: "#ddd6da", box: "#f6f1f3" };
const DARK = { card: "#1c171f", ink: "#f5eff3", muted: "#b9afbd", line: "#443a48", box: "#29222d" };

function cover(context: Context, picture: Picture, box: Rect) {
  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  const to = fitRect(picture.width, picture.height, box, "cover");
  context.drawImage(picture.source, to.x, to.y, to.width, to.height);
  context.restore();
}

/** One line, shortened with dots when it is too long. */
function oneLine(context: Context, text: string, width: number) {
  if (context.measureText(text).width <= width) return text;
  const letters = graphemes(text);
  while (letters.length && context.measureText(`${letters.join("")}...`).width > width) letters.pop();
  return `${letters.join("")}...`;
}

/**
 * Lays out one post. `draw` paints it at 1080 px wide; `shownLetters` is null when the whole caption fits.
 * Every shape here is generic on purpose: no logo, icon or arrangement is taken from a real app.
 */
export function composePost(context: Context, post: Post, pictures: Picture[], current: number, avatar: Picture | null) {
  const { layout } = post;
  const story = layout === "story";
  const colors = story ? { ...DARK, ink: "#ffffff", muted: "#ffffff" } : post.dark ? DARK : LIGHT;
  const picture = pictures[Math.min(current, pictures.length - 1)];
  const rtl = isRtl(post.caption);
  const size = layout === "text" ? 46 : story ? 44 : 36;
  const lineHeight = Math.round(size * (rtl ? 1.7 : 1.4));
  const captionFont = `${size}px ${FONT}`;
  context.save();
  context.font = captionFont;
  const measure = (text: string) => context.measureText(text).width;
  const all = post.caption.trim() ? wrapLines(post.caption.trim(), INNER, measure) : [];
  const { lines, cut } = cutLines(all, post.cut ? CUT_AFTER[layout] : MOST_LINES[layout], INNER, measure, DOTS + MORE);
  context.restore();
  const captionHeight = lines.length ? lines.length * lineHeight + 28 : 0;
  const several = pictures.length > 1 && (layout === "photo" || story);

  const top = 176;
  const actions = 104;
  const linkBox = { x: EDGE, y: top + captionHeight, width: INNER, height: 515 + 150 };
  const height = {
    photo: top + WIDTH + (several ? 48 : 0) + actions + captionHeight + (captionHeight ? 20 : 0),
    text: top + captionHeight + actions,
    link: linkBox.y + linkBox.height + 12 + actions,
    story: 1920,
  }[layout];

  const drawHeader = (c: Context, y: number) => {
    const radius = 48;
    const cx = EDGE + radius;
    c.save();
    c.beginPath();
    c.arc(cx, y + radius, radius, 0, Math.PI * 2);
    c.clip();
    if (avatar) cover(c, avatar, { x: EDGE, y, width: radius * 2, height: radius * 2 });
    else {
      c.fillStyle = "#b8f2dc";
      c.fillRect(EDGE, y, radius * 2, radius * 2);
      c.fillStyle = "#0b3d2e";
      c.font = `600 46px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText((graphemes(post.name.trim())[0] ?? "?").toLocaleUpperCase(), cx, y + radius + 3);
    }
    c.restore();
    const x = cx + radius + 24;
    const room = WIDTH - EDGE - x;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    c.font = `600 38px ${FONT}`;
    c.fillStyle = colors.ink;
    c.direction = isRtl(post.name) ? "rtl" : "ltr";
    const name = oneLine(c, post.name.trim() || "Display name", room - (post.badge ? 52 : 0));
    c.fillText(name, x, y + 42);
    if (post.badge) {
      const bx = x + c.measureText(name).width + 30;
      c.fillStyle = "#1d7a5a";
      c.beginPath();
      c.arc(bx, y + 29, 17, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#ffffff";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(bx - 8, y + 29);
      c.lineTo(bx - 2, y + 35);
      c.lineTo(bx + 8, y + 23);
      c.stroke();
    }
    c.font = `30px ${FONT}`;
    c.fillStyle = colors.muted;
    c.direction = "ltr";
    c.fillText(oneLine(c, [post.handle.trim(), post.time.trim()].filter(Boolean).join("  |  "), room), x, y + 86);
  };

  const drawCaption = (c: Context, y: number) => {
    c.font = captionFont;
    c.textBaseline = "middle";
    c.direction = rtl ? "rtl" : "ltr";
    c.textAlign = rtl ? "right" : "left";
    const x = rtl ? WIDTH - EDGE : EDGE;
    lines.forEach((line, index) => {
      const middle = y + index * lineHeight + lineHeight / 2;
      c.fillStyle = colors.ink;
      const ends = cut && index === lines.length - 1;
      const text = ends ? line + DOTS.trim() : line;
      c.fillText(text, x, middle);
      if (!ends) return;
      c.fillStyle = colors.muted;
      const after = c.measureText(line + DOTS).width;
      c.fillText(MORE, rtl ? x - after : x + after, middle);
    });
  };

  const drawActions = (c: Context, y: number) => {
    c.strokeStyle = colors.ink;
    c.fillStyle = colors.ink;
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.font = `600 32px ${FONT}`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.direction = "ltr";
    const middle = y + actions / 2;
    c.beginPath();
    c.moveTo(EDGE + 24, middle + 20);
    c.bezierCurveTo(EDGE - 14, middle - 6, EDGE + 6, middle - 34, EDGE + 24, middle - 12);
    c.bezierCurveTo(EDGE + 42, middle - 34, EDGE + 62, middle - 6, EDGE + 24, middle + 20);
    c.stroke();
    const likes = oneLine(c, post.likes.trim(), 260);
    c.fillText(likes, EDGE + 64, middle + 1);
    const x = EDGE + 64 + (likes ? c.measureText(likes).width + 40 : 24);
    roundedRect(c, { x, y: middle - 21, width: 48, height: 34 }, 10);
    c.stroke();
    c.beginPath();
    c.moveTo(x + 13, middle + 14);
    c.lineTo(x + 13, middle + 25);
    c.lineTo(x + 25, middle + 14);
    c.stroke();
    c.fillText(oneLine(c, post.comments.trim(), 260), x + 64, middle + 1);
  };

  const drawDots = (c: Context, y: number) => {
    pictures.forEach((_, index) => {
      c.globalAlpha = index === current ? 1 : 0.35;
      c.fillStyle = colors.ink;
      c.beginPath();
      c.arc(WIDTH / 2 + (index - (pictures.length - 1) / 2) * 28, y, 8, 0, Math.PI * 2);
      c.fill();
    });
    c.globalAlpha = 1;
  };

  const drawLink = (c: Context) => {
    c.save();
    roundedRect(c, linkBox, 24);
    c.clip();
    c.fillStyle = colors.box;
    c.fillRect(linkBox.x, linkBox.y, linkBox.width, linkBox.height);
    if (picture) cover(c, picture, { ...linkBox, height: 515 });
    c.textBaseline = "middle";
    const line = (text: string, font: string, color: string, y: number) => {
      c.font = font;
      c.fillStyle = color;
      const right = isRtl(text);
      c.direction = right ? "rtl" : "ltr";
      c.textAlign = right ? "right" : "left";
      c.fillText(oneLine(c, text, INNER - 64), right ? linkBox.x + INNER - 32 : linkBox.x + 32, linkBox.y + y);
    };
    line(post.linkTitle.trim() || "Page title", `600 36px ${FONT}`, colors.ink, 515 + 52);
    line(post.linkSite.trim(), `28px ${FONT}`, colors.muted, 515 + 104);
    c.restore();
    c.strokeStyle = colors.line;
    c.lineWidth = 2;
    roundedRect(c, linkBox, 24);
    c.stroke();
  };

  const draw = (c: Context) => {
    c.save();
    c.fillStyle = colors.card;
    c.fillRect(0, 0, WIDTH, height);
    if (story) {
      if (picture) cover(c, picture, { x: 0, y: 0, width: WIDTH, height });
      // Dark bands keep white text readable on any photo.
      const band = (from: number, to: number) => {
        const shade = c.createLinearGradient(0, from, 0, to);
        shade.addColorStop(0, "#000000bf");
        shade.addColorStop(0.7, "#0000008c");
        shade.addColorStop(1, "#00000000");
        c.fillStyle = shade;
        c.fillRect(0, Math.min(from, to), WIDTH, Math.abs(to - from));
      };
      band(0, 340);
      if (lines.length) band(height, height - captionHeight - 300);
      drawHeader(c, 100);
      drawCaption(c, height - captionHeight - 110);
      if (several) drawDots(c, height - 70);
    } else {
      drawHeader(c, 40);
      if (layout === "photo") {
        const image = { x: 0, y: top, width: WIDTH, height: WIDTH };
        c.fillStyle = colors.box;
        c.fillRect(image.x, image.y, image.width, image.height);
        if (picture) cover(c, picture, image);
        let y = top + WIDTH;
        if (several) {
          drawDots(c, y + 32);
          y += 48;
        }
        drawActions(c, y);
        drawCaption(c, y + actions);
      } else {
        drawCaption(c, top);
        if (layout === "link") drawLink(c);
        drawActions(c, height - actions);
      }
    }
    if (post.watermark) {
      c.translate(WIDTH / 2, story || layout === "photo" ? height / 2 : height * 0.55);
      c.rotate(-0.3);
      c.font = `800 ${Math.min(210, Math.max(110, height / 5))}px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.direction = "ltr";
      c.lineWidth = 6;
      c.strokeStyle = "#00000066";
      c.fillStyle = "#ffffff80";
      c.strokeText("Mockup", 0, 0);
      c.fillText("Mockup", 0, 0);
    }
    c.restore();
  };
  // Spaces at line ends are dropped by wrapping, so this count is close, not exact.
  return { height, draw, shownLetters: cut ? graphemes(lines.join(" ")).length : null };
}
