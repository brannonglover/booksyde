/**
 * New Year's fireworks: a single burst (the logo and ornaments), and a strip of
 * them with falling confetti, one tile per 240 × 48, laid end to end along the
 * foot of the header. Everything sits wholly inside its tile, so tiles join
 * without a seam. Plain path data so web and mobile draw the same sky.
 */

const W = 240;
const H = 48;

const n = (v: number) => String(Math.round(v * 100) / 100);

/** `count` rays about (12, 12), from `inner` to `outer`, starting `turn` of a step round. */
function rays(count: number, inner: number, outer: number, turn = 0): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + turn) / count) * Math.PI * 2;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    return `M${n(12 + x * inner)} ${n(12 + y * inner)}L${n(12 + x * outer)} ${n(12 + y * outer)}`;
  }).join("");
}

/** One burst (viewBox 0 0 24 24): eight long rays with a spark off each end, eight short ones between. Stroke it, round caps. */
export const burstArt = {
  viewBox: "0 0 24 24",
  long: rays(8, 2.5, 8.6),
  short: rays(8, 4.6, 7, 0.5),
  /** Zero-length strokes: round caps draw them as dots. */
  sparks: rays(8, 11, 11.01),
  strokeWidth: 1.05,
} as const;

/** Colours that show up on both champagne paper and the midnight sky. */
const GOLD = "#C9993F";
const CHAMPAGNE = "#DDBB6B";
const BLUE = "#6F86B8";
const ROSE = "#C27A7A";

export type Burst = { x: number; y: number; size: number; rotate: number; color: string };

export const fireworksArt = {
  width: W,
  height: H,
  viewBox: `0 0 ${W} ${H}`,
  /** Centre, width and turn of each burst. */
  bursts: [
    { x: 24, y: 25, size: 36, rotate: 8, color: GOLD },
    { x: 66, y: 15, size: 22, rotate: 0, color: BLUE },
    { x: 106, y: 28, size: 30, rotate: 14, color: CHAMPAGNE },
    { x: 146, y: 16, size: 24, rotate: 5, color: ROSE },
    { x: 184, y: 26, size: 36, rotate: 18, color: BLUE },
    { x: 222, y: 14, size: 20, rotate: 0, color: GOLD },
  ] as Burst[],
  confetti: [
    { cx: 47, cy: 38, r: 1.4, color: ROSE },
    { cx: 50, cy: 9, r: 1.1, color: CHAMPAGNE },
    { cx: 70, cy: 36, r: 1.6, color: GOLD },
    { cx: 86, cy: 8, r: 1.3, color: GOLD },
    { cx: 84, cy: 41, r: 1.1, color: BLUE },
    { cx: 127, cy: 7, r: 1.4, color: BLUE },
    { cx: 129, cy: 40, r: 1.4, color: GOLD },
    { cx: 152, cy: 38, r: 1.2, color: CHAMPAGNE },
    { cx: 165, cy: 7, r: 1.2, color: GOLD },
    { cx: 207, cy: 40, r: 1.5, color: ROSE },
    { cx: 226, cy: 36, r: 1.3, color: CHAMPAGNE },
    { cx: 203, cy: 6, r: 1.1, color: CHAMPAGNE },
  ],
} as const;

/** Where a burst goes: scaled from the 24-unit art and turned about its centre. */
export function burstTransform(b: Burst) {
  return `translate(${b.x} ${b.y}) rotate(${b.rotate}) scale(${n(b.size / 24)}) translate(-12 -12)`;
}

/** The fireworks tile as a standalone SVG document (for a CSS background on the web). */
export function fireworksSvg(): string {
  const bursts = fireworksArt.bursts
    .map((b) => `<path transform="${burstTransform(b)}" stroke="${b.color}" d="${burstArt.long}${burstArt.short}${burstArt.sparks}"/>`)
    .join("");
  const confetti = fireworksArt.confetti.map((c) => `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="${c.color}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fireworksArt.viewBox}" width="${W}" height="${H}"><g fill="none" stroke-width="${burstArt.strokeWidth}" stroke-linecap="round">${bursts}</g>${confetti}</svg>`;
}
