"use client";

import { countPromoVisit, FROM_PARAM } from "@booksyde/shared";
import { useEffect } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { REFERRAL_COOKIE, REFERRAL_DAYS, REFERRAL_VALUE } from "@/lib/referral-cookie";
import { createClient } from "@/lib/supabase/client";

/**
 * Notices a visit from an author's own link (…?from=their-address): counts it,
 * and remembers whose it was in case the visitor joins. In the browser, since
 * the page itself is cached. Takes the parameter off the address, so a reload
 * isn't a second visit and a reader who copies it shares the plain page.
 */
export function PromoVisit({ page }: { page: "author" | "book" }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const from = url.searchParams.get(FROM_PARAM);
    if (!from) return;
    url.searchParams.delete(FROM_PARAM);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (!REFERRAL_VALUE.test(from)) return;
    countPromoVisit(createClient(), from)
      .then((authorId) => {
        if (!authorId) return;
        const secure = window.location.protocol === "https:" ? "; secure" : "";
        document.cookie = `${REFERRAL_COOKIE}=${from}; path=/; max-age=${REFERRAL_DAYS * 86_400}; samesite=lax${secure}`;
        captureEvent(AnalyticsEvent.AuthorPromotionClicked, { author_id: authorId, page });
      })
      .catch(() => {});
  }, [page]);
  return null;
}
