import { authorPath, comingLabel, type FollowedAuthor, getFollowedAuthors, getFollowedUpcoming, getMyReminders, isAuthorMedia, type Reminder } from "@booksyde/shared";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BookCover } from "@/components/book-cover";
import { FollowAuthorButton } from "@/components/follow-author-button";
import { ReminderButton } from "@/components/reminder-button";
import { ShelfBook } from "@/components/shelf-book";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { VerifiedBadge } from "@/components/verified-badge";
import { requireReader } from "@/lib/author-access";

/*
 * The authors a reader follows, and what's coming from them. Private: nobody
 * else sees who's on it. Mirrored by apps/mobile/src/app/following.tsx.
 */

export const metadata: Metadata = { title: "Authors you follow", robots: { index: false } };

export default function FollowingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Only you see this</p>
          <h1 className="mt-3 text-balance font-display text-5xl leading-none sm:text-6xl">
            Authors you <em className="text-accent">follow</em>
          </h1>
        </header>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
          <Following />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Following() {
  const { supabase } = await requireReader("/following");
  const [authors, upcoming, reminders] = await Promise.all([getFollowedAuthors(supabase), getFollowedUpcoming(supabase), getMyReminders(supabase)]);
  if (!authors.length) {
    return (
      <>
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <p className="max-w-md text-lg text-muted">
            Nobody yet. Follow an author from their page and we’ll tell you when they have a new book on the way.
          </p>
          <Link href="/search" className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
            Find an author
          </Link>
        </div>
        <Reminders reminders={reminders} />
      </>
    );
  }
  return (
    <>
      <section aria-labelledby="coming-up" className="flex flex-col gap-6">
        <h2 id="coming-up" className="border-b border-border pb-4 font-display text-4xl leading-none">
          Coming up
        </h2>
        {upcoming.length ? (
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {upcoming.map((b) => (
              <li key={b.id}>
                <ShelfBook workId={b.id} title={b.title} linkClassName="group block">
                  <BookCover title={b.title} author={b.author_name} src={b.cover_url} color={b.cover_color} sizes="(min-width: 1024px) 160px, 45vw" />
                  <span className="mt-3 block font-display text-lg leading-tight group-hover:text-accent">{b.title}</span>
                  <span className="block text-sm">{b.author_name}</span>
                  <span className="block text-xs text-muted">{comingLabel(b)}</span>
                </ShelfBook>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nothing with a date yet. When one of them has a book on the way, it’ll be here and in your news.</p>
        )}
      </section>
      <Reminders reminders={reminders} />
      <section aria-labelledby="authors" className="flex flex-col gap-2">
        <h2 id="authors" className="border-b border-border pb-4 font-display text-4xl leading-none">
          {authors.length} {authors.length === 1 ? "author" : "authors"}
        </h2>
        <ul className="divide-y divide-border">
          {authors.map((a) => (
            <AuthorRow key={a.id} author={a} />
          ))}
        </ul>
      </section>
    </>
  );
}

/** Books they've asked us about, whoever wrote them. */
function Reminders({ reminders }: { reminders: Reminder[] }) {
  if (!reminders.length) return null;
  return (
    <section aria-labelledby="reminders" className="flex flex-col gap-2">
      <h2 id="reminders" className="border-b border-border pb-4 font-display text-4xl leading-none">
        We’ll tell you when they’re out
      </h2>
      <ul className="divide-y divide-border">
        {reminders.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
            <Link href={`/books/${b.id}`} className="group flex min-w-0 items-center gap-4">
              <BookCover title={b.title} author={b.author_name} src={b.cover_url} color={b.cover_color} sizes="48px" className="w-12 shrink-0" />
              <span className="min-w-0">
                <span className="block font-display text-2xl leading-tight group-hover:text-accent">{b.title}</span>
                <span className="block text-sm text-muted">{[b.author_name, comingLabel(b)].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
            <div className="w-full sm:w-72">
              <ReminderButton workId={b.id} title={b.title} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AuthorRow({ author: a }: { author: FollowedAuthor }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <Link href={authorPath(a)} className="group flex min-w-0 items-center gap-4">
        <span aria-hidden className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-green font-display text-2xl text-paper">
          {a.name[0]}
          {a.photo_url ? (
            // Wikimedia's portraits get resized; an author's own is small already.
            <Image src={a.photo_url} alt="" fill sizes="56px" unoptimized={isAuthorMedia(a.photo_url)} className="object-cover object-top" />
          ) : null}
        </span>
        <span className="font-display text-2xl leading-tight group-hover:text-accent">
          {a.name}
          {a.is_verified ? <VerifiedBadge /> : null}
        </span>
      </Link>
      <FollowAuthorButton authorId={a.id} initialCount={0} />
    </li>
  );
}
