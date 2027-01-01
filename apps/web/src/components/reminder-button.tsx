"use client";

import { getReminder, setReminder } from "@booksyde/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

/** On a book still to come: asks us to say when it's out. Personal, so it loads in the browser. */
export function ReminderButton({ workId, title }: { workId: string; title: string }) {
  // undefined while loading; null when signed out.
  const [on, setOn] = useState<boolean | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    let live = true;
    getReminder(createClient(), workId)
      .then((r) => live && setOn(r))
      .catch(() => live && setOn(false));
    return () => {
      live = false;
    };
  }, [workId]);

  const look = "flex w-full items-center justify-center gap-2 rounded-full border border-border px-6 py-3 font-semibold transition hover:border-accent hover:text-accent disabled:opacity-60";
  if (on === null) {
    return (
      <Link href={`/sign-in?next=${encodeURIComponent(pathname)}`} className={`mt-3 ${look}`}>
        Sign in to hear when it’s out
      </Link>
    );
  }

  async function toggle() {
    setBusy(true);
    setFailed(false);
    try {
      await setReminder(createClient(), workId, !on);
      if (!on) captureEvent(AnalyticsEvent.AuthorReleaseReminderEnabled, { work_id: workId });
      setOn(!on);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button type="button" onClick={toggle} disabled={busy || on === undefined} className={look}>
        {on ? (
          <>
            <span aria-hidden className="text-success">
              ✓
            </span>
            We’ll tell you when it’s out
          </>
        ) : (
          "Tell me when it’s out"
        )}
        <span className="sr-only">: {title}</span>
      </button>
      {failed ? (
        <p role="alert" className="mt-2 text-center text-sm text-accent">
          That didn’t work. Try again?
        </p>
      ) : null}
    </div>
  );
}
