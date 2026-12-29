import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { UnsubscribeForm } from "./unsubscribe-form";

/*
 * Where an email's unsubscribe link lands: the monthly letter's, or with
 * ?list=authors the one about authors and release dates. It asks before doing
 * anything, so a mail scanner opening the link can't unsubscribe anyone; the
 * mail app's own one-click button posts to /api/email/unsubscribe instead.
 */

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

type SearchParams = Promise<{ token?: string; list?: string }>;

export default function UnsubscribePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-border/40" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const { token, list } = await searchParams;
  const authors = list === "authors";
  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Letters from Booksyde</p>
        <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
          Stop the <em className="text-accent">{authors ? "author and release" : "next-read"}</em> emails?
        </h1>
        <p className="mt-3 text-lg text-muted">
          {authors
            ? "These are the reminders you asked for when a book comes out, and news from authors you follow. You can stop both here, no sign-in needed."
            : "Near the end of each month we send a few ideas for your next book, and now and then a note when a book you searched for arrives. You can stop both here, no sign-in needed."}
        </p>
      </header>
      {token ? (
        <UnsubscribeForm token={token} authors={authors} />
      ) : (
        <p className="text-muted">This link is missing its token. Open the unsubscribe link from the email again.</p>
      )}
    </>
  );
}
