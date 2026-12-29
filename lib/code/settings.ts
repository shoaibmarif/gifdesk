import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { THEMES, type ThemeId } from "./themes.ts";
import { LANGUAGES, type LanguageId } from "./tokenize.ts";

export interface CodeSettings {
  language: LanguageId | "auto";
  theme: ThemeId;
  fontSize: number;
  lineNumbers: boolean;
  /** Line numbers to mark, as typed: "2, 4-6". */
  highlight: string;
  padding: number;
  title: string;
  bgType: "gradient" | "solid" | "none";
  color: string;
  color2: string;
  angle: number;
  tab: number;
  wrap: boolean;
  column: number;
  diff: boolean;
}

export const DEFAULTS: CodeSettings = {
  language: "auto",
  theme: "plum",
  fontSize: 16,
  lineNumbers: false,
  highlight: "",
  padding: 48,
  title: "",
  bgType: "gradient",
  color: "#ffd3dd",
  color2: "#ff9db4",
  angle: 45,
  tab: 2,
  wrap: false,
  column: 80,
  diff: false,
};
/** About 2,500 lines. Long enough for a file, short enough to stay quick while typing. */
export const MAX_CODE = 100_000;
/** Longer links get cut by chat and mail apps. */
export const MAX_LINK = 8_000;

const within = (value: unknown, low: number, high: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : fallback;
const text = (value: unknown, longest: number, fallback: string) => (typeof value === "string" ? value.slice(0, longest) : fallback);
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
const color = (value: unknown, fallback: string) => (typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : fallback);
const isKey = <T extends object>(object: T, value: unknown): value is keyof T => typeof value === "string" && Object.hasOwn(object, value);

/** Settings from a link or from storage are never trusted: every value is checked and kept inside its range. */
export function cleanSettings(raw: unknown): CodeSettings {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    language: isKey(LANGUAGES, from.language) ? from.language : "auto",
    theme: isKey(THEMES, from.theme) ? from.theme : DEFAULTS.theme,
    fontSize: within(from.fontSize, 12, 24, DEFAULTS.fontSize),
    lineNumbers: flag(from.lineNumbers, DEFAULTS.lineNumbers),
    highlight: text(from.highlight, 200, ""),
    padding: within(from.padding, 16, 96, DEFAULTS.padding),
    title: text(from.title, 60, ""),
    bgType: from.bgType === "solid" || from.bgType === "none" ? from.bgType : "gradient",
    color: color(from.color, DEFAULTS.color),
    color2: color(from.color2, DEFAULTS.color2),
    angle: within(from.angle, 0, 360, DEFAULTS.angle),
    tab: from.tab === 4 ? 4 : 2,
    wrap: flag(from.wrap, DEFAULTS.wrap),
    column: within(from.column, 40, 120, DEFAULTS.column),
    diff: flag(from.diff, DEFAULTS.diff),
  };
}

export const cleanCode = (code: string) => code.replace(/\r\n?/g, "\n").slice(0, MAX_CODE);

/** Packs the code and its look into the part of a web address after "#", which browsers do not send to the server. */
export function encodeShare(code: string, settings: CodeSettings): string {
  const packed = deflateSync(strToU8(JSON.stringify({ v: 1, code, ...settings })), { level: 9 });
  const hash = `#code=${btoa(strFromU8(packed, true)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}`;
  if (hash.length > MAX_LINK) throw new Error("This code is too long for a link. Share the picture, or make the code shorter.");
  return hash;
}

/** Reads a share link. Returns null when the address holds no code, and throws a readable error when it is damaged. */
export function decodeShare(hash: string): { code: string; settings: CodeSettings } | null {
  if (!hash.startsWith("#code=")) return null;
  try {
    if (hash.length > MAX_LINK) throw new Error("too long");
    const packed = strToU8(atob(hash.slice(6).replaceAll("-", "+").replaceAll("_", "/")), true);
    // A fixed output size stops a tiny link from unpacking into gigabytes. UTF-8 needs up to 3 bytes a character.
    const out = inflateSync(packed, { out: new Uint8Array(MAX_CODE * 3 + 4_000) });
    const raw = JSON.parse(strFromU8(out)) as { v?: unknown; code?: unknown } | null;
    if (raw?.v !== 1 || typeof raw.code !== "string") throw new Error("wrong shape");
    return { code: cleanCode(raw.code), settings: cleanSettings(raw) };
  } catch {
    throw new Error("This share link is damaged or incomplete. The example is shown instead.");
  }
}
