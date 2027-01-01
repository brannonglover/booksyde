"use client";

import { useState } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";

type Shared = { author_id: string; work_id?: string };

const button = "rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:border-accent hover:text-accent";

/** Copies some text and says so. If the browser won't, the text is beside it to select. */
export function CopyButton({ text, label, method, shared }: { text: string; label: string; method: "copy" | "badge"; shared: Shared }) {
  const [note, setNote] = useState("");
  return (
    <span className="inline-flex items-center gap-3">
      <button
        type="button"
        className={button}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
          } catch {
            setNote("Your browser wouldn’t copy it. Select it instead.");
            return;
          }
          captureEvent(AnalyticsEvent.AuthorProfileShared, { ...shared, method, location: "studio" });
          setNote("Copied");
          setTimeout(() => setNote(""), 2500);
        }}
      >
        {label}
      </button>
      <span role="status" className="text-sm text-muted">
        {note}
      </span>
    </span>
  );
}

/** The device's share sheet, on the phones and tablets that have a good one. */
export function ShareSheetButton({ url, title, shared }: { url: string; title: string; shared: Shared }) {
  return (
    <button
      type="button"
      // Desktop share sheets are clumsy; Copy is there for those.
      className={`${button} hidden pointer-coarse:inline-block`}
      onClick={async () => {
        try {
          await navigator.share({ title, url });
          captureEvent(AnalyticsEvent.AuthorProfileShared, { ...shared, method: "share", location: "studio" });
        } catch {
          // Closed without sharing, or not supported: Copy is beside it.
        }
      }}
    >
      Share
    </button>
  );
}
