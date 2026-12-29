"use client";

import { markNoticesRead } from "@booksyde/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const READ = "booksyde:notices-read";

/** The way to the inbox, with how many are unread. Keyed by the count where it's used, so a new count starts afresh. */
export function NoticeBell({ unread }: { unread: number }) {
  const [read, setRead] = useState(false);
  useEffect(() => {
    const onRead = () => setRead(true);
    window.addEventListener(READ, onRead);
    return () => window.removeEventListener(READ, onRead);
  }, []);
  const count = read ? 0 : unread;
  const label = count ? `Notifications, ${count} unread` : "Notifications";
  return (
    <Link href="/notifications" aria-label={label} title={label} className="relative grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-text">
      <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5Z" />
        <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
      </svg>
      {count ? (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.65rem] font-bold leading-none text-paper">
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}

/** On the inbox: marks what's there read, and clears the bell. */
export function MarkNoticesRead() {
  useEffect(() => {
    markNoticesRead(createClient())
      .then(() => window.dispatchEvent(new Event(READ)))
      // Still unread next time, which does no harm.
      .catch(() => {});
  }, []);
  return null;
}
