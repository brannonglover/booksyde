import { newYear } from "./season";

/**
 * The New Year's greeting: a few seconds of fireworks over the whole screen,
 * once per device each year, on the reader's first visit of 1 to 7 January.
 * The show is written down here so web and mobile put on the same one
 * (components/new-year-greeting.tsx in each app).
 */

/** Later than the season's own last day, so readers who don't stop by on the 1st still get their greeting. */
export const GREETING_LAST_DAY = 7;

/** The year to greet on a given day, or null when it isn't the time. */
export function greetingYear(date: Date = new Date()): number | null {
  return date.getMonth() === 0 && date.getDate() <= GREETING_LAST_DAY ? date.getFullYear() : null;
}

/** The year to show when previewing out of season: from July on, the one coming up. */
export function previewGreetingYear(date: Date = new Date()): number {
  return date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);
}

/** Remembers the last year greeted: the key in localStorage (web) and AsyncStorage (mobile). */
export const GREETING_STORAGE_KEY = "booksyde-new-year";

export type GreetingBurst = {
  /** Centre, as a percentage of the screen's width and height. */
  x: number;
  y: number;
  /** Width, as a percentage of the screen's shorter side. */
  size: number;
  rotate: number;
  color: string;
  /** When it goes off, in ms from the start. Its rocket leaves `flight` ms earlier. */
  at: number;
};

const CHAMPAGNE = "#F0D9A0";
const BLUE = "#9DB2E0";
const ROSE = "#E3A3A0";

export const newYearGreeting = {
  /** All times in ms. */
  duration: 5000,
  fadeIn: 450,
  fadeOut: 700,
  /** A rocket's climb, and how long its burst takes to open and die away. */
  flight: 600,
  burn: 1700,
  /** The sky, mostly opaque so a little of the page shows through. */
  sky: "rgba(20, 27, 51, 0.94)",
  text: "#FBF7EC",
  /** Bursts are drawn so large here that their lines need thinning: a share of burstArt.strokeWidth. */
  stroke: 0.35,
  gold: newYear.gold,
  /** Above and below the words, never behind them. */
  bursts: [
    { x: 20, y: 22, size: 36, rotate: 8, color: newYear.gold, at: 700 },
    { x: 80, y: 17, size: 42, rotate: 0, color: CHAMPAGNE, at: 1100 },
    { x: 76, y: 80, size: 34, rotate: 14, color: BLUE, at: 1500 },
    { x: 48, y: 13, size: 26, rotate: 5, color: ROSE, at: 1850 },
    { x: 22, y: 82, size: 44, rotate: 18, color: CHAMPAGNE, at: 2150 },
    { x: 88, y: 30, size: 24, rotate: 0, color: BLUE, at: 2450 },
    { x: 52, y: 88, size: 28, rotate: 10, color: newYear.gold, at: 2700 },
    { x: 14, y: 14, size: 30, rotate: 4, color: ROSE, at: 2900 },
  ] as GreetingBurst[],
} as const;
