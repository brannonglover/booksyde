"use client";

import { useState } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";

/** The device's share sheet where there is one, else copies the link. */
export function ShareAuthorButton({ authorId, name, path, location }: { authorId: string; name: string; path: string; location: "author" | "studio" }) {
  const [note, setNote] = useState("");

  async function share() {
    const url = `${window.location.origin}${path}`;
    // Desktop share sheets are clumsy; there, a copied link is what people want.
    const sheet = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
    try {
      if (sheet) await navigator.share({ title: `${name} on Booksyde`, url });
      else await navigator.clipboard.writeText(url);
    } catch (e) {
      // Closing the share sheet isn't a failure.
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote(url);
      return;
    }
    captureEvent(AnalyticsEvent.AuthorProfileShared, { author_id: authorId, method: sheet ? "share" : "copy", location });
    if (!sheet) {
      setNote("Link copied");
      setTimeout(() => setNote(""), 2500);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={share}
        className="rounded-full border border-border px-6 py-2.5 font-semibold hover:border-accent hover:text-accent"
      >
        Share
      </button>
      <span role="status" className="select-all text-sm text-muted">
        {note}
      </span>
    </span>
  );
}
