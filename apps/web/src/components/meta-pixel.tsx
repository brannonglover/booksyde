"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackingAllowed } from "@/lib/analytics";
import { cameFromMetaAd, META_PIXEL_ID, MetaEvent, trackMeta } from "@/lib/meta";

/** Meta's loader snippet: defines window.fbq and queues calls until fbevents.js arrives. */
function loadPixel(pixelId: string) {
  /* eslint-disable */
  const w = window as any;
  if (w.fbq) return;
  const n: any = (w.fbq = function (...args: unknown[]) {
    n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args);
  });
  if (!w._fbq) w._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  /* eslint-enable */
  w.fbq("init", pixelId);
}

/**
 * Starts the Meta Pixel for visitors from our Meta ads (see lib/meta.ts) and
 * records a PageView on every navigation, client-side ones included.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const on = useRef<boolean | null>(null);

  useEffect(() => {
    if (on.current === null) {
      on.current = META_PIXEL_ID !== "" && trackingAllowed() && cameFromMetaAd();
      if (on.current) loadPixel(META_PIXEL_ID);
    }
    if (on.current) trackMeta(MetaEvent.PageView);
  }, [pathname]);

  return null;
}
