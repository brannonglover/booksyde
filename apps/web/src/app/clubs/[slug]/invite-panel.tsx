"use client";

import { clubInvitePath, getClubInviteToken } from "@booksyde/shared";
import { useState, useTransition } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

/**
 * Owners and moderators of a private club get a secret link to send to
 * friends: anyone signed in who opens it can join. Resetting it makes links
 * already sent stop working.
 */
export function InvitePanel({ clubId, slug }: { clubId: string; slug: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  const load = (reset = false) => {
    setError(false);
    setCopied(false);
    startTransition(async () => {
      try {
        const token = await getClubInviteToken(createClient(), clubId, { reset });
        setUrl(`${window.location.origin}${clubInvitePath(token)}`);
        if (reset) captureEvent(AnalyticsEvent.ClubInviteReset, { slug });
      } catch {
        setError(true);
      }
    });
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      captureEvent(AnalyticsEvent.ClubInviteShared, { method: "copy", slug });
    } catch {
      setError(true);
    }
  };

  const reset = () => {
    if (window.confirm("Make a new link? The old one will stop working, but nobody who already joined is removed.")) {
      load(true);
    }
  };

  if (!url) {
    return (
      <div className="flex flex-col items-center gap-1.5 sm:items-start">
        <button
          type="button"
          onClick={() => load()}
          disabled={pending}
          className="rounded-full border border-border bg-surface px-6 py-2.5 font-semibold text-text hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {pending ? "Getting link…" : "Invite friends"}
        </button>
        {error ? <p className="text-sm text-accent">That didn&rsquo;t work. Try again?</p> : null}
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-2 rounded-2xl border border-border bg-surface p-4 text-left">
      <p className="text-sm text-muted">
        Send this link to the friends you want in the club. Anyone with it can join, so share it only with them.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          aria-label="Invite link"
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-xl border border-border bg-surface-raised px-3 py-2 text-sm text-text outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className="rounded-full bg-primary px-5 py-2 font-semibold text-primary-text hover:opacity-90"
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <button
          type="button"
          onClick={reset}
          disabled={pending}
          className="font-semibold text-muted hover:text-accent disabled:opacity-60"
        >
          {pending ? "Making a new link…" : "Reset link"}
        </button>
        {error ? <span className="text-accent">That didn&rsquo;t work. Try again?</span> : null}
      </div>
    </div>
  );
}
