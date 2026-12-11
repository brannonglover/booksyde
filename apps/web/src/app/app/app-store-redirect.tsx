"use client";

import posthog from "posthog-js";
import { useEffect, useRef } from "react";
import { AnalyticsEvent } from "@/lib/analytics";
import { MetaEvent, trackMeta } from "@/lib/meta";
import { APP_STORE_URL } from "@/lib/site";

/**
 * App Store Connect's provider token (App Analytics → Acquisition → Campaigns →
 * Generate a campaign link: the `pt` in the link). Without it Apple ignores `ct`,
 * but the link still works.
 */
const PROVIDER_TOKEN = process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN ?? "";

/** The App Store link, tagged with the ad's campaign (Apple allows 40 characters). */
function appStoreLink(params: URLSearchParams) {
  const campaign = [params.get("utm_source"), params.get("utm_campaign")].filter(Boolean).join("_") || "website";
  const url = new URL(APP_STORE_URL);
  if (PROVIDER_TOKEN) url.searchParams.set("pt", PROVIDER_TOKEN);
  url.searchParams.set("ct", campaign.replace(/[^\w-]/g, "").slice(0, 40));
  url.searchParams.set("mt", "8");
  return url.toString();
}

/** Sign-up on the website, keeping the ad's utm_* tags so PostHog still credits the ad. */
function signUpLink(params: URLSearchParams) {
  const utm = new URLSearchParams([...params].filter(([key]) => key.startsWith("utm_")));
  return `/sign-up${utm.size ? `?${utm}` : ""}`;
}

/**
 * True on an iPhone, iPad or iPod, where the App Store can install the app. iPadOS
 * Safari says it is a Mac, so a "Mac" with a touch screen counts too.
 */
function canInstallApp() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Records the visit, then sends an iPhone or iPad to the App Store and anything else
 * (Android, desktop) to sign-up on the website, since the app is iPhone-only so far.
 * Both links are on the page too, for when the hand-over is blocked.
 */
export function AppStoreRedirect() {
  const storeButton = useRef<HTMLAnchorElement>(null);
  const webButton = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const store = appStoreLink(params);
    const web = signUpLink(params);
    // The buttons carry the campaign too, for when the redirect is blocked.
    if (storeButton.current) storeButton.current.href = store;
    if (webButton.current) webButton.current.href = web;

    if (!canInstallApp()) {
      // The /app pageview has already recorded the ad; sign-up's own pageview carries the tags on.
      window.location.replace(web);
      return;
    }

    if (posthog.__loaded) {
      // $pageview already carries the utm_* tags; this one says they were sent on to the store.
      posthog.capture(
        AnalyticsEvent.AppStoreClicked,
        {
          campaign: new URL(store).searchParams.get("ct"),
          location: "app_page",
          // Spelled out so the dashboard's per-ad table can group this event like the pageview.
          ...Object.fromEntries([...params].filter(([key]) => key.startsWith("utm_"))),
        },
        { send_instantly: true, transport: "sendBeacon" },
      );
    }
    // Ads optimized for this event find people who go on to the App Store, not just clickers.
    trackMeta(MetaEvent.AppStoreClick, { campaign: new URL(store).searchParams.get("ct") });
    // A moment for PostHog and the Pixel to send, then off to the App Store.
    const timer = setTimeout(() => window.location.replace(store), 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <h1 className="font-display text-4xl">Taking you to Booksyde…</h1>
      <p className="text-muted">Booksyde is free on iPhone and on the web.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <a ref={storeButton} href={APP_STORE_URL} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
          Get the iPhone app
        </a>
        <a ref={webButton} href="/sign-up" className="rounded-full border border-border px-6 py-3 font-semibold hover:bg-surface">
          Use it on the web
        </a>
      </div>
    </>
  );
}
