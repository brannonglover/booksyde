import type { AnalyticsEventName } from "@booksyde/shared";

/**
 * Product analytics (PostHog). Every event Booksyde sends is named here, so the
 * PostHog dashboard and the code agree on spelling.
 *
 * Analytics is off unless NEXT_PUBLIC_POSTHOG_KEY is set, and even then only
 * the live site sends events (see instrumentation-client.ts and
 * lib/analytics-server.ts): local dev, `next start` and preview deploys stay
 * out of the data even with the real key in .env.local.
 */
export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
/** The PostHog region the /ingest proxy forwards to (see next.config.ts). */
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
export const analyticsEnabled = POSTHOG_KEY !== "";

/** Hosts whose visits count. Anywhere else, PostHog never starts. */
export const ANALYTICS_HOSTS = ["www.booksyde.co", "booksyde.co"];

/**
 * Opening any page with `?notrack` stops analytics in that browser for good:
 * for the team's own devices and Claude's test browsers. `?notrack=off` undoes it.
 */
export const NO_TRACK_PARAM = "notrack";
export const NO_TRACK_STORAGE_KEY = "booksyde:notrack";

/**
 * Browser only: true on the live site, in a browser that hasn't opted out with
 * `?notrack`. Also reads the switch from the URL and remembers it. Used by
 * PostHog (instrumentation-client.ts) and the Meta Pixel (components/meta-pixel.tsx).
 */
export function trackingAllowed() {
  if (!ANALYTICS_HOSTS.includes(window.location.hostname)) return false;
  const choice = new URLSearchParams(window.location.search).get(NO_TRACK_PARAM);
  try {
    if (choice === "off") localStorage.removeItem(NO_TRACK_STORAGE_KEY);
    else if (choice !== null) localStorage.setItem(NO_TRACK_STORAGE_KEY, "1");
    return localStorage.getItem(NO_TRACK_STORAGE_KEY) === null;
  } catch {
    // Storage blocked: the switch can't stick, but still honour it on this page.
    return choice === null || choice === "off";
  }
}

// Event names live in @booksyde/shared so the app sends the same ones.
export { AnalyticsEvent, type AnalyticsEventName } from "@booksyde/shared";

/**
 * Props for a link or button whose clicks should be tracked. Works in server
 * components: the click listener in components/analytics.tsx picks them up.
 *
 *   <Link href="/discover" {...track("discover_clicked", { location: "header" })}>
 *
 * becomes `data-track="discover_clicked" data-track-location="header"`.
 */
export function track(event: AnalyticsEventName, props: Record<string, string | number> = {}) {
  const attrs: Record<string, string> = { "data-track": event };
  for (const [key, value] of Object.entries(props)) attrs[`data-track-${key.replace(/_/g, "-")}`] = String(value);
  return attrs;
}
