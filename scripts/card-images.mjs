// Draws the home page card pictures into public/cards. Run: node scripts/card-images.mjs
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const W = 640;
const H = 480;
const GREEN = "#228b22";
const OUT = new URL("../public/cards/", import.meta.url);

const grad = (id, ...stops) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`)
    .join("")}</linearGradient>`;

const DEFS = `<defs>
${grad("dusk", "#35457a", "#c9728a", "#ffc48a")}${grad("day", "#5db4e6", "#d6f0fb")}${grad("mist", "#a8d5cf", "#f2f3da")}
${grad("night", "#141d42", "#5b4a86", "#e98a7c")}${grad("sand", "#f7b267", "#fde8c4")}${grad("lake", "#e59a92", "#4a5a8c")}
${grad("water", "#1f86b8", "#0e557f")}${grad("backA", "#2f7d5b", "#123c34")}${grad("backB", "#f3b48b", "#c96b7d")}${grad("backC", "#5c6fb5", "#2b2f63")}
<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#10201a" flood-opacity=".28"/></filter>
<filter id="grey"><feColorMatrix type="saturate" values="0.05"/></filter>
</defs>`;

const pine = (x, y, s, c) =>
  `<path fill="${c}" d="M${x} ${y - 60 * s}l${14 * s} ${24 * s}h${-7 * s}l${12 * s} ${20 * s}h${-38 * s}l${12 * s} ${-20 * s}h${-7 * s}z"/><path fill="#4b3a2c" d="M${x - 2 * s} ${y - 16 * s}h${4 * s}v${16 * s}h${-4 * s}z"/>`;

const building = (x, y, w, c, seed) => {
  let s = `<path fill="${c}" d="M${x} ${y}h${w}v200h${-w}z"/>`;
  for (let r = 0; r < 9; r++)
    for (let k = 0; k * 9 + 9 < w; k++)
      if ((r * 7 + k * 5 + seed) % 3) s += `<path fill="#ffd98a" opacity=".85" d="M${x + 5 + k * 9} ${y + 8 + r * 12}h4v6h-4z"/>`;
  return s;
};

// Each scene fills 200 x 200.
const SCENES = {
  mountain: `<path fill="url(#dusk)" d="M0 0h200v200H0z"/><circle cx="128" cy="78" r="17" fill="#ffe7b3"/>
<path fill="#8a6a94" d="M0 122l38-42 26 24 40-52 44 54 22-20 30 30v30H0z"/><path fill="#fff" opacity=".85" d="M104 52l-15 20 9-3 7 6 8-7 9 5z"/>
<path fill="#4b4a78" d="M0 134l46-32 36 28 34-22 44 30 40-26v34H0z"/><path fill="url(#lake)" d="M0 142h200v58H0z"/>
<path stroke="#ffe7b3" stroke-width="2" opacity=".7" d="M112 150h32M118 158h22M108 167h38M120 177h18"/>`,
  sea: `<path fill="url(#day)" d="M0 0h200v200H0z"/><circle cx="50" cy="44" r="15" fill="#fff4bf"/>
<path fill="#fff" d="M118 46a11 11 0 0 1 21-4 9 9 0 0 1 14 8h-40a5 5 0 0 1 5-4z"/><path fill="url(#water)" d="M0 108h200v60H0z"/>
<path fill="#fff" d="M98 58v52H64z"/><path fill="#ef6f53" d="M103 70v40h26z"/><path fill="#6b3f2a" d="M62 114h72l-11 14H74z"/>
<path stroke="#fff" stroke-width="2" opacity=".5" d="M14 128h30M146 122h34M40 142h46M120 140h40"/><path fill="#f6dfae" d="M0 164q60-14 110 0t90-4v40H0z"/>`,
  forest: `<path fill="url(#mist)" d="M0 0h200v200H0z"/><circle cx="146" cy="50" r="16" fill="#fffbe0"/><path fill="#8bbfa7" d="M0 98q50-36 100-8t100-14v124H0z"/>
<path fill="#559477" d="M0 124q60-28 110-4t90-10v90H0z"/>${[14, 38, 60, 150, 172, 192].map((x, i) => pine(x, 140 - (i % 2) * 8, 0.75, "#3c7a5d")).join("")}
<path fill="#2f6b4b" d="M0 152q70-22 200 2v46H0z"/>${[24, 56, 164].map((x, i) => pine(x, 176 + i * 4, 1.2, "#1d4d37")).join("")}<path fill="#e8d9ae" d="M96 200q-4-26 16-46h8q-10 20 14 46z"/>`,
  city: `<path fill="url(#night)" d="M0 0h200v200H0z"/><circle cx="154" cy="38" r="12" fill="#fff3d0"/>
<path fill="#4b4378" d="M0 110h22V92h20v24h26V84h22v30h30V88h24v24h30V98h26v102H0z"/>
${building(8, 104, 32, "#2a2852", 1)}${building(46, 72, 28, "#232149", 2)}${building(80, 112, 36, "#2d2a57", 0)}${building(122, 62, 30, "#211f45", 1)}${building(158, 100, 34, "#2a2852", 2)}
<path fill="#171631" d="M0 178h200v22H0z"/>`,
  desert: `<path fill="url(#sand)" d="M0 0h200v200H0z"/><circle cx="66" cy="66" r="19" fill="#fff3d6"/><path fill="#e08e4f" d="M0 120q60-40 110-6t90-14v100H0z"/>
<path fill="#c86f3c" d="M0 150q50-30 100-6t100-12v68H0z"/><path fill="#a9552f" d="M0 178q80-24 200 0v22H0z"/>
<path fill="none" stroke="#3f7a4e" stroke-width="10" stroke-linecap="round" d="M146 158V96M146 134h-17v-18M146 126h17v-20"/>`,
  coffee: `<path fill="#d9b18c" d="M0 0h200v200H0z"/><path stroke="#c79a72" stroke-width="2" d="M0 40h200M0 82h200M0 124h200M0 166h200"/>
<circle cx="102" cy="104" r="66" fill="#000" opacity=".12"/><circle cx="100" cy="98" r="64" fill="#f8f5ef"/><circle cx="100" cy="98" r="60" fill="none" stroke="#e3dccf" stroke-width="2"/>
<path fill="none" stroke="#fff" stroke-width="10" d="M134 84q26-2 22 16t-26 12"/><circle cx="100" cy="98" r="41" fill="#fff"/><circle cx="100" cy="98" r="35" fill="#8a5432"/>
<path fill="#f3dcc0" d="M100 122c-34-20-22-42-8-40 5 1 8 6 8 8 0-2 3-7 8-8 14-2 26 20-8 40z"/>`,
};

let clip = 0;
const pic = (scene, x, y, w, h, r = 6, extra = "") =>
  `<clipPath id="c${++clip}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#c${clip})" ${extra}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">${SCENES[scene]}</svg></g>`;
const box = (x, y, w, h, r = 10, fill = "#fff") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" filter="url(#sh)"/>`;
const bar = (x, y, w, c = "#dfe3e1", h = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
const text = (t, x, y, size, c = "#fff", anchor = "middle") =>
  `<text x="${x}" y="${y}" font-family="Poppins, Segoe UI, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${c}" text-anchor="${anchor}">${t}</text>`;
const back = (c) => `<path fill="${c}" d="M0 0h${W}v${H}H0z"/>`;
const badge = (t, x, y) => `<rect x="${x}" y="${y}" width="66" height="34" rx="6" fill="${GREEN}"/>${text(t, x + 33, y + 25, 21)}`;
const arrow = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="32" fill="${GREEN}" stroke="#fff" stroke-width="5"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M${x - 13} ${y}h25M${x + 2} ${y - 11}l11 11-11 11"/>`;
const player = (scene, x, y, w, h) =>
  `${box(x, y, w, h, 12, "#16181a")}${pic(scene, x + 8, y + 8, w - 16, h - 50, 6)}<circle cx="${x + w / 2}" cy="${y + (h - 34) / 2}" r="27" fill="#fff" opacity=".94"/><path fill="#16181a" d="M${x + w / 2 - 8} ${y + (h - 34) / 2 - 13}l22 13-22 13z"/>${bar(x + 16, y + h - 25, w - 32, "#4b5054", 7)}${bar(x + 16, y + h - 25, (w - 32) * 0.45, "#4cc24c", 7)}`;
const card = (scene, x, y, w, h) => box(x, y, w, h, 12) + pic(scene, x + 9, y + 9, w - 18, h - 18, 6);
const dots = (x, y) => ["#f0655a", "#f4bd4f", "#58c15a"].map((c, i) => `<circle cx="${x + i * 21}" cy="${y}" r="6.5" fill="${c}"/>`).join("");
const browser = (scene, x, y, w, h) =>
  `${box(x, y, w, h, 14)}${dots(x + 24, y + 24)}${bar(x + 96, y + 13, w - 118, "#e9ecea", 22)}${pic(scene, x + 8, y + 48, w - 16, h - 56, 8)}`;

const CARDS = {
  "collage-maker": () => back("#e4e9e6") + box(90, 50, 460, 380, 12) + pic("mountain", 104, 64, 246, 352) + pic("sea", 362, 64, 174, 170) + pic("coffee", 362, 246, 174, 170),
  "instagram-grid-splitter": () => {
    let s = back("#f0e3d8");
    for (let i = 0; i < 9; i++) {
      const x = 126 + (i % 3) * 132;
      const y = 46 + Math.floor(i / 3) * 132;
      s += `<svg x="${x}" y="${y}" width="124" height="124" viewBox="${(i % 3) * 66.7} ${Math.floor(i / 3) * 66.7} 66.6 66.6">${SCENES.mountain}</svg><circle cx="${x + 22}" cy="${y + 22}" r="15" fill="${GREEN}"/>${text(i + 1, x + 22, y + 28.5, 18)}`;
    }
    return s;
  },
  "image-stitcher": () =>
    back("#dfe8ee") + box(196, 24, 248, 432, 12) + pic("sea", 206, 34, 228, 138, 4) + pic("forest", 206, 172, 228, 138, 0) + pic("desert", 206, 310, 228, 136, 4) +
    [172, 310].map((y) => `<path stroke="${GREEN}" stroke-width="5" stroke-dasharray="14 10" d="M150 ${y}h340"/><circle cx="150" cy="${y}" r="9" fill="${GREEN}"/><circle cx="490" cy="${y}" r="9" fill="${GREEN}"/>`).join(""),
  "video-to-gif": () => back("#e2e6ee") + player("sea", 40, 96, 330, 250) + card("sea", 366, 190, 236, 200) + badge("GIF", 386, 210) + arrow(366, 176),
  "gif-maker-and-editor": () =>
    back("#e6e2ef") + `<g transform="rotate(-9 320 200)">${card("desert", 150, 50, 290, 230)}</g><g transform="rotate(6 320 200)">${card("forest", 200, 46, 290, 230)}</g>${card("mountain", 175, 60, 290, 230)}${badge("GIF", 195, 80)}` +
    box(70, 334, 500, 104, 12, "#1c1f21") + ["mountain", "forest", "desert", "sea", "city"].map((s, i) => pic(s, 84 + i * 95, 348, 88, 76, 5)).join("") + `<rect x="82" y="346" width="92" height="80" rx="7" fill="none" stroke="#4cc24c" stroke-width="5"/>`,
  "gif-compressor": () => back("#e3ece4") + card("forest", 50, 60, 320, 280) + badge("GIF", 70, 80) + card("forest", 410, 176, 184, 164) + arrow(390, 200) + bar(50, 382, 320, "#aeb8b1", 20) + bar(410, 382, 76, GREEN, 20),
  "gif-to-video": () => back("#ebe4dd") + card("desert", 38, 80, 256, 216) + badge("GIF", 58, 100) + player("desert", 270, 158, 334, 254) + arrow(286, 176),
  "gif-frame-splitter": () =>
    back("#e2e8ee") + card("city", 190, 34, 260, 214) + badge("GIF", 210, 54) + `<path fill="none" stroke="${GREEN}" stroke-width="5" stroke-linecap="round" d="M320 252v28M134 306v-26h372v26M320 280v26"/>` +
    [0, 1, 2].map((i) => `${box(52 + i * 186, 306, 164, 136, 10)}${pic("city", 60 + i * 186, 314, 148, 120, 5)}<circle cx="${82 + i * 186}" cy="336" r="15" fill="${GREEN}"/>${text(i + 1, 82 + i * 186, 342.5, 18)}`).join(""),
  "before-after-slider": () =>
    back("#e8e8e8") + box(60, 50, 520, 380, 12) + pic("sea", 72, 62, 496, 356, 6) + `<clipPath id="half"><path d="M72 62h248v356H72z"/></clipPath><g clip-path="url(#half)">${pic("sea", 72, 62, 496, 356, 6, 'filter="url(#grey)"')}</g>` +
    `<path stroke="#fff" stroke-width="6" d="M320 62v356"/><circle cx="320" cy="240" r="32" fill="${GREEN}" stroke="#fff" stroke-width="5"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M311 229l-11 11 11 11M329 229l11 11-11 11"/>`,
  "image-annotator": () =>
    back("#dfe6ea") + browser("mountain", 60, 46, 520, 388) + `<rect x="330" y="150" width="150" height="112" rx="8" fill="none" stroke="#e5352b" stroke-width="8"/><path fill="none" stroke="#e5352b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" d="M176 356q34-92 134-122M282 218l30 15-19 28"/>` +
    `<circle cx="176" cy="366" r="25" fill="${GREEN}" stroke="#fff" stroke-width="4"/>${text(1, 176, 375, 26)}<circle cx="480" cy="150" r="25" fill="${GREEN}" stroke="#fff" stroke-width="4"/>${text(2, 480, 159, 26)}`,
  "screenshot-beautifier": () =>
    back("url(#backB)") + box(96, 76, 448, 328, 16) + dots(122, 104) + bar(120, 138, 92, "#e6eae8", 236).replace('rx="118"', 'rx="8"') + bar(134, 156, 62, GREEN) + bar(134, 180, 52) + bar(134, 204, 58) + bar(134, 228, 44) + pic("forest", 228, 138, 292, 128, 8) + pic("coffee", 228, 280, 138, 94, 8) + pic("city", 382, 280, 138, 94, 8),
  "browser-window-frame": () => back("url(#backC)") + browser("sea", 66, 60, 508, 360),
  "device-mockup": () =>
    back("#e6e9e4") + box(66, 74, 430, 284, 16, "#1b1d1f") + pic("mountain", 80, 88, 402, 256, 6) + `<path fill="#c4c9c7" d="M30 358h502v12a16 16 0 0 1-16 16H46a16 16 0 0 1-16-16z"/><path fill="#a5aba8" d="M236 358h90v7h-90z"/>` +
    box(448, 156, 142, 280, 24, "#1b1d1f") + pic("mountain", 457, 165, 124, 262, 16) + `<rect x="495" y="174" width="48" height="12" rx="6" fill="#1b1d1f"/>`,
  "social-post-mockup": () =>
    back("#dde6f0") + box(150, 26, 340, 428, 16) + pic("forest", 170, 44, 48, 48, 24) + bar(232, 52, 120, "#3a3f3d", 11) + bar(232, 74, 76) + pic("coffee", 150, 108, 340, 250, 0) +
    `<path fill="#e5352b" d="M186 402c-24-15-16-31-6-30 4 0 6 4 6 6 0-2 2-6 6-6 10-1 18 15-6 30z"/><path fill="none" stroke="#3a3f3d" stroke-width="4" stroke-linejoin="round" d="M222 373h28v19h-15l-8 8v-8h-5zM272 374l30-3-14 29-5-15z"/>` + bar(170, 418, 220),
  "code-to-image": () => {
    const rows = [[0, "#e58bd0", 70, "#7cc7ff", 110], [1, "#7cc7ff", 90, "#f5c46b", 130], [1, "#e58bd0", 54, "#a4dd8a", 180], [2, "#a4dd8a", 120, "#d9dee2", 60], [2, "#f5c46b", 80, "#7cc7ff", 100], [1, "#d9dee2", 36, "#e58bd0", 0], [0, "#d9dee2", 24, "", 0]];
    return back("url(#backA)") + box(90, 62, 460, 356, 16, "#1b2023") + dots(118, 92) +
      rows.map(([d, a, w1, b, w2], i) => text(i + 1, 124, 145 + i * 38, 17, "#667077") + bar(152 + d * 32, 132 + i * 38, w1, a, 13) + (w2 ? bar(164 + d * 32 + w1, 132 + i * 38, w2, b, 13) : "")).join("");
  },
};

mkdirSync(OUT, { recursive: true });
await Promise.all(
  Object.entries(CARDS).map(([name, draw]) =>
    sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}${draw()}</svg>`))
      .webp({ quality: 82 })
      .toFile(decodeURIComponent(OUT.pathname).replace(/^\/([A-Z]:)/i, "$1") + `${name}.webp`),
  ),
);
