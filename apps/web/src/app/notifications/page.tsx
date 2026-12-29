import { describeNotice, formatDay, getNotices, type Notice } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookCover } from "@/components/book-cover";
import { MarkNoticesRead } from "@/components/notice-bell";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { requireReader } from "@/lib/author-access";

/*
 * A reader's inbox: updates and new books from authors they follow, and books
 * they asked to hear about. Opening it marks everything read; what was new
 * stays marked until they leave. Mirrored by apps/mobile/src/app/notifications.tsx.
 */

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

const PAGE = 30;
type Search = Promise<Record<string, string | string[] | undefined>>;

export default function NotificationsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Only you see this</p>
            <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
              What’s <em className="text-accent">new</em>
            </h1>
          </div>
          <Link href="/settings/email" className="text-sm font-semibold text-accent hover:underline">
            Choose what you hear about
          </Link>
        </header>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
          <Inbox searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Inbox({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireReader("/notifications");
  const page = Math.min(100, Math.max(1, Math.trunc(Number((await searchParams).page)) || 1));
  const notices = await getNotices(supabase, { limit: PAGE, skip: (page - 1) * PAGE });
  if (!notices.length) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
        <p className="max-w-md text-lg text-muted">
          {page > 1
            ? "That’s everything."
            : "Nothing yet. Follow an author, or ask to be told when a book comes out, and you’ll hear about it here."}
        </p>
        <Link href={page > 1 ? "/notifications" : "/discover"} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
          {page > 1 ? "Back to the top" : "Find something to look forward to"}
        </Link>
      </div>
    );
  }
  const now = new Date();
  return (
    <>
      <MarkNoticesRead />
      <ul className="flex flex-col gap-3">
        {notices.map((n) => (
          <Row key={n.id} notice={n} now={now} />
        ))}
      </ul>
      {notices.length === PAGE ? (
        <Link
          href={`/notifications?page=${page + 1}`}
          className="self-center rounded-full border border-border px-6 py-2.5 font-semibold hover:border-accent hover:text-accent"
        >
          Older
        </Link>
      ) : null}
    </>
  );
}

function Row({ notice: n, now }: { notice: Notice; now: Date }) {
  const { kicker, title, line, update } = describeNotice(n, now);
  return (
    <li>
      <Link
        href={update ? `/authors/${update.authorId}/updates?post=${update.id}` : `/books/${n.work_id}`}
        className={`group flex items-center gap-4 rounded-2xl border p-4 transition hover:border-accent/60 ${
          n.read_at ? "border-border" : "border-accent/40 bg-accent/5"
        }`}
        {...track(AnalyticsEvent.NotificationOpened, { kind: n.kind })}
      >
        {n.work_id ? (
          <BookCover title={n.work_title} author={n.author_name ?? ""} src={n.cover_url} color={n.cover_color} sizes="56px" className="w-14 shrink-0" />
        ) : (
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-green font-display text-2xl text-paper">
            {n.author_name?.[0]}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted">
            {n.read_at ? null : <span className="mr-1.5 font-semibold text-accent">New</span>}
            {kicker}
          </span>
          <span className="mt-0.5 line-clamp-2 font-display text-xl leading-tight group-hover:text-accent">{title}</span>
          {line ? <span className="mt-0.5 line-clamp-2 text-sm">{line}</span> : null}
        </span>
        <time dateTime={n.created_at} className="hidden shrink-0 self-start text-xs text-muted sm:block">
          {formatDay(n.created_at)}
        </time>
      </Link>
    </li>
  );
}
