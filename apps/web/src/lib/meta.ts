/**
 * Meta (Facebook/Instagram) ad conversions. Ads only learn who to show
 * themselves to from the conversions they hear about: without these, Meta can
 * only optimize for clicks and finds people who click a lot but rarely join.
 *
 * Only for visitors who came from one of our Meta ads: the Pixel starts when a
 * page is opened from a Facebook or Instagram ad (an `fbclid`, or
 * `utm_source=facebook|instagram`), and keeps running for that browser after.
 * Everyone else never loads Meta's script, and the sign-up conversion is only
 * sent for a browser the Pixel marked. The same live-site and `?notrack` rules
 * as PostHog apply (see trackingAllowed in lib/analytics.ts).
 *
 * Off unless NEXT_PUBLIC_META_PIXEL_ID is set. The server-side sign-up
 * conversion (Conversions API, lib/meta-server.ts) also needs META_CAPI_TOKEN.
 */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";

/** Set in a browser that arrived from a Meta ad; the Pixel only runs there. */
export const FROM_META_STORAGE_KEY = "booksyde:from-meta";

/** utm_source values our Meta ads use. */
const META_SOURCES = ["facebook", "fb", "instagram", "ig", "meta"];

/** True when this page was opened from a Meta ad, or an earlier one was. Remembers the first. */
export function cameFromMetaAd() {
  const params = new URLSearchParams(window.location.search);
  const fromAd = params.has("fbclid") || META_SOURCES.includes((params.get("utm_source") ?? "").toLowerCase());
  try {
    if (fromAd) localStorage.setItem(FROM_META_STORAGE_KEY, "1");
    return fromAd || localStorage.getItem(FROM_META_STORAGE_KEY) !== null;
  } catch {
    return fromAd;
  }
}

/** Meta's standard and custom event names we send, in one place. */
export const MetaEvent = {
  PageView: "PageView",
  /** Standard event, sent from the server when an account is made (lib/meta-server.ts). */
  CompleteRegistration: "CompleteRegistration",
  /** Custom event: /app handed an iPhone visitor to the App Store. */
  AppStoreClick: "AppStoreClick",
  /** Standard event: the first tap into the sign-up form. */
  Lead: "Lead",
} as const;

type Fbq = ((...args: unknown[]) => void) & { loaded?: boolean };

/** Sends an event to the Pixel, if it's running in this browser. */
export function trackMeta(event: (typeof MetaEvent)[keyof typeof MetaEvent], params: Record<string, unknown> = {}) {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (!fbq) return;
  const standard = event !== MetaEvent.AppStoreClick;
  fbq(standard ? "track" : "trackCustom", event, params);
}
