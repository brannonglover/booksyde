import type { CSSProperties } from "react";


/** Ink colours readers can pick for bookplates, avatars and club covers. */
export const inks = [
  { hex: "#2D4A3E", name: "Library green" },
  { hex: "#8B3A2B", name: "Oxblood" },
  { hex: "#2F4A66", name: "Ink blue" },
  { hex: "#5B3A5E", name: "Aubergine" },
  { hex: "#B8893A", name: "Gilt" },
  { hex: "#6F8B5E", name: "Sage" },
  { hex: "#B0565A", name: "Rosewood" },
  { hex: "#1F1B16", name: "Iron-gall" },
] as const;

export const DEFAULT_INK = inks[0].hex;

/**
 * The same ink, lifted so it shows on a dark card: hue kept, lightness raised to
 * at least 62% and a touch of colour kept, so Library green reads as green, not
 * grey. Leaves anything that isn't a #rrggbb colour as it is.
 */
export function inkOnDark(ink: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(ink);
  if (!m) return ink;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const l0 = (max + min) / 2;
  const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  const l = Math.max(l0, 0.62);
  const s = d ? Math.max(s0, 0.3) : 0;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const hex = (v: number) => Math.round((v + l - c / 2) * 255).toString(16).padStart(2, "0");
  return `#${hex(r1)}${hex(g1)}${hex(b1)}`.toUpperCase();
}

/** CSS variables for an ink and its dark-card lift; pair with inkBorder and inkText. */
export function inkVars(ink: string) {
  return { "--ink": ink, "--ink-dark": inkOnDark(ink) } as CSSProperties;
}
/** Border and text in the reader's ink, lifted on dark cards (set inkVars on this element or above). */
export const inkBorder = "[border-color:var(--ink)] dark:[border-color:var(--ink-dark)]";
export const inkText = "[color:var(--ink)] dark:[color:var(--ink-dark)]";
