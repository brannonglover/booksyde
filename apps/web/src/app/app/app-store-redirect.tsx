"use client";

import posthog from "posthog-js";
import { useEffect, useRef } from "react";
import { AnalyticsEvent } from "@/lib/analytics";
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

/** Records the visit, then hands over to the App Store; a button in case the hand-over is blocked. */
export function AppStoreRedirect() {
  const button = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const link = appStoreLink(params);
    // The button carries the campaign too, for when the redirect is blocked.
    if (button.current) button.current.href = link;
    if (posthog.__loaded) {
      // $pageview already carries the utm_* tags; this one says they were sent on to the store.
      posthog.capture(
        AnalyticsEvent.AppStoreClicked,
        {
          campaign: new URL(link).searchParams.get("ct"),
          location: "app_page",
          // Spelled out so the dashboard's per-ad table can group this event like the pageview.
          ...Object.fromEntries([...params].filter(([key]) => key.startsWith("utm_"))),
        },
        { send_instantly: true, transport: "sendBeacon" },
      );
    }
    // A moment for PostHog to send, then off to the App Store.
    const timer = setTimeout(() => window.location.replace(link), 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <h1 className="font-display text-4xl">Opening the App Store…</h1>
      <p className="text-muted">Booksyde is free on iPhone.</p>
      <a ref={button} href={APP_STORE_URL} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
        Get Booksyde on the App Store
      </a>
    </>
  );
}
