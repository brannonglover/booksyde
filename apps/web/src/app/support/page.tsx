import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SUPPORT_EMAIL } from "@/lib/site";

/*
 * Help and contact. This is the app's Support URL in App Store Connect, so it
 * has to give readers a way to reach us. Keep the answers true to both apps:
 * where something only works on the website, say so.
 */

export const metadata: Metadata = {
  title: "Help & support",
  description: "Get help with Booksyde, or write to us at support@booksyde.co.",
  alternates: { canonical: "/support" },
};

const questions: { q: string; a: ReactNode }[] = [
  {
    q: "How do I keep track of where I am in a book?",
    a: (
      <>
        Shelve it as <em>Reading</em>, then tap <em>Update page</em> on the home screen or the book’s page and enter
        the page you’re on. Your progress shows on Home and on your shelves.
      </>
    ),
  },
  {
    q: "How do book clubs keep spoilers hidden?",
    a: (
      <>
        Each club asks where you are in the book. When someone posts, they can mark the page it talks about, and readers
        who haven’t reached that page see that the post exists but not what it says, until they catch up. Your own posts
        are never hidden from you.
      </>
    ),
  },
  {
    q: "Where do a book’s moods come from?",
    a: (
      <>
        Readers vote on how each book felt to them. Until enough readers have voted, a book starts with a first guess
        taken from its description, and its page says so. Add your vote under <em>How did it feel to you?</em> on any
        book.
      </>
    ),
  },
  {
    q: "Can I bring my books over from Goodreads?",
    a: (
      <>
        Yes, on the website. Export your library from Goodreads, then sign in at booksyde.co and go to{" "}
        <Link href="/settings/import" className="text-accent underline underline-offset-4">
          Settings › Import
        </Link>
        . Your shelves and ratings come with you.
      </>
    ),
  },
  {
    q: "Can I keep my reading private?",
    a: (
      <>
        Yes. Make your profile private when you edit your bookplate. Readers then have to ask to follow you, and only
        the ones you accept see your shelves and activity. Clubs can be private too.
      </>
    ),
  },
  {
    q: "How do I stop the monthly email?",
    a: (
      <>
        Turn off <em>Your next read, monthly</em> in your notification settings, or use the unsubscribe link at the bottom of
        any of the emails.
      </>
    ),
  },
  {
    q: "How do I hear when a book comes out?",
    a: (
      <>
        Open a book that isn’t out yet and choose <em>Tell me when it’s out</em>. We’ll tell you on the day, in your
        notifications and by email, even if the date moves. Follow its author to hear about their other books too.
      </>
    ),
  },
  {
    q: "How do I delete my account?",
    a: (
      <>
        In the app, open your profile, tap <em>Edit your bookplate</em> and scroll to <em>Delete your account</em>. On
        the website it’s at the bottom of{" "}
        <Link href="/settings/profile" className="text-accent underline underline-offset-4">
          Edit your bookplate
        </Link>
        . Your account goes straight away, along with your photo, shelves, ratings, reviews, posts and follows, and it
        can’t be undone. Clubs you run pass to another member. If you can’t sign in, email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`} className="text-accent underline underline-offset-4">
          {SUPPORT_EMAIL}
        </a>{" "}
        from the address on your account and we’ll delete it for you.
      </>
    ),
  },
];

export default function SupportPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Help &amp; support</p>
          <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
            How can we <em className="text-accent">help?</em>
          </h1>
          <p className="mt-3 text-lg text-muted">
            Something not working, an idea for Booksyde, or a book that’s been misshelved? We read every message.
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h2 className="font-display text-3xl leading-tight">Write to us</h2>
          <p className="mt-2 text-muted">
            Tell us what you were doing and, if you can, which device you were on. A screenshot helps too.
          </p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-5 inline-flex items-center rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-text"
          >
            {SUPPORT_EMAIL}
          </a>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-3xl leading-tight">Common questions</h2>
          <dl className="mt-4 divide-y divide-border border-y border-border">
            {questions.map(({ q, a }) => (
              <div key={q} className="py-5">
                <dt className="font-semibold">{q}</dt>
                <dd className="mt-2 leading-relaxed text-muted">{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="mt-10 text-sm text-muted">
          How we look after your information is in our{" "}
          <Link href="/privacy" className="text-accent underline underline-offset-4">
            privacy policy
          </Link>
          , and what’s OK to post is in our{" "}
          <Link href="/terms" className="text-accent underline underline-offset-4">
            terms and house rules
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
