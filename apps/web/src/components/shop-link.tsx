"use client";

import { countBuyClick } from "@booksyde/shared";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

/** A link to buy a book. Counts the click towards the book's daily total, which its author can see. */
export function ShopLink({
  workId,
  store,
  opens,
  href,
  rel,
  children,
}: {
  workId: string;
  store: string;
  opens: string;
  href: string;
  rel: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel={rel}
      onClick={() => void countBuyClick(createClient(), workId)}
      className="inline-block py-1 font-semibold underline decoration-border underline-offset-4 transition [overflow-wrap:anywhere] hover:text-accent hover:decoration-accent"
      {...track(AnalyticsEvent.BuyLinkClicked, { work_id: workId, store, opens })}
    >
      {children} <span aria-hidden>↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
