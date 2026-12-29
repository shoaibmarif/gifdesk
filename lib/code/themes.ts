import type { TokenType } from "./tokenize.ts";

export interface Theme {
  name: string;
  light: boolean;
  background: string;
  /** Row colours, kept close to the background so every token stays readable on them. */
  highlight: string;
  add: string;
  remove: string;
  /** Line numbers and the window title. */
  muted: string;
  tokens: Record<TokenType, string>;
}

export const THEMES = {
  plum: {
    name: "Plum night (dark)",
    light: false,
    background: "#211a2b",
    highlight: "#3a2e4a",
    add: "#173a30",
    remove: "#4d2030",
    muted: "#b3a6c2",
    tokens: { plain: "#f3edf7", keyword: "#ff9ebb", string: "#a5ecc5", comment: "#b9abc9", number: "#ffcc8f", punct: "#d5c9e0", name: "#a9d1ff", type: "#d9bcff" },
  },
  slate: {
    name: "Slate (dark)",
    light: false,
    background: "#1b2027",
    highlight: "#2e3743",
    add: "#17392b",
    remove: "#482228",
    muted: "#a2adba",
    tokens: { plain: "#e8edf2", keyword: "#8ec5ff", string: "#b7e39a", comment: "#a9b4c0", number: "#ffc18a", punct: "#c4ced9", name: "#ffe08a", type: "#8fe3e0" },
  },
  lagoon: {
    name: "Lagoon (dark)",
    light: false,
    background: "#0c2830",
    highlight: "#1a414b",
    add: "#0f4334",
    remove: "#4a2733",
    muted: "#9fc0c6",
    tokens: { plain: "#e6f6f5", keyword: "#7fe3d0", string: "#ffe19a", comment: "#a6c5ca", number: "#ffb8a1", punct: "#bfdade", name: "#b0d8ff", type: "#d8c8ff" },
  },
  cocoa: {
    name: "Cocoa (dark)",
    light: false,
    background: "#2a1f1a",
    highlight: "#46362d",
    add: "#2a3f26",
    remove: "#562a25",
    muted: "#c4ab9c",
    tokens: { plain: "#f8ede4", keyword: "#ffb37a", string: "#c9e08f", comment: "#cbb3a5", number: "#ffa9b0", punct: "#dfcdbf", name: "#ffdc8c", type: "#a8dfd3" },
  },
  paper: {
    name: "Paper (light)",
    light: true,
    background: "#ffffff",
    highlight: "#fff1bf",
    add: "#d9f7e3",
    remove: "#ffe2e5",
    muted: "#635b66",
    tokens: { plain: "#241a20", keyword: "#a8154a", string: "#1d6040", comment: "#635b66", number: "#8a3f00", punct: "#4d434a", name: "#1b4fa3", type: "#6b2fa8" },
  },
  mint: {
    name: "Mint cream (light)",
    light: true,
    background: "#f2fbf6",
    highlight: "#d3f0e0",
    add: "#c5efcf",
    remove: "#ffdfdc",
    muted: "#4b5d55",
    tokens: { plain: "#17302a", keyword: "#8a1f5c", string: "#22591f", comment: "#4b5d55", number: "#853800", punct: "#3b4d46", name: "#174a8c", type: "#5d2f9c" },
  },
} satisfies Record<string, Theme>;
export type ThemeId = keyof typeof THEMES;
