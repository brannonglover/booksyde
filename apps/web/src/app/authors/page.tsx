import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BookCover } from "@/components/book-cover";
import { BookObject } from "@/components/book-object";
import { Ornament, SectionHeading, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SUPPORT_EMAIL } from "@/lib/site";

/*
 * Booksyde for Authors: what a claimed page gets an author, and how to claim
 * one. Keep it true to Author Studio: nothing here that isn't there today.
 */

const description =
  "Claim your author page on Booksyde: showcase your books, build a following, announce your next release and see how readers are finding you. Free.";

export const metadata: Metadata = {
  title: "Booksyde for Authors",
  description,
  alternates: { canonical: "/authors" },
  openGraph: { type: "website", siteName: "Booksyde", url: "/authors", title: "Booksyde for Authors", description },
};

const offers: { title: string; text: string }[] = [
  { title: "A page that’s yours", text: "Your photo, your words and your links, with a verified badge so readers know it’s really you. Pick the book you’d like them to start with." },
  { title: "All your books together", text: "Add the ones we’re missing, put details right, and link to the shops you’d rather readers used." },
  { title: "A following that lasts", text: "Readers follow you and hear your news in your own words: a cover reveal, a signing, a note from the middle of chapter twelve. Anyone already following you stays." },
  { title: "A launch worth waiting for", text: "List your next book before it’s out. Readers can shelve it and ask to be reminded the day it arrives." },
  { title: "A sense of how it’s going", text: "See visits, new followers, and how many readers want your books, are reading them or have finished." },
  { title: "Things to share", text: "A link, QR codes, ready-made graphics and a badge for your website, for your page and for each of your books." },
];

const steps: { title: string; text: string }[] = [
  { title: "Find yourself", text: "Most published authors are in our catalogue already. If you aren’t, ask us to add you." },
  { title: "Show us it’s you", text: "Your website, your publisher’s page or a social profile is usually enough. Only the people who check claims see it." },
  { title: "Make it yours", text: "We check each claim by hand and email you. Then Author Studio opens, and your page is yours to fill in." },
];

const questions: { q: string; a: ReactNode }[] = [
  { q: "What does it cost?", a: "Nothing. Claiming your page and everything in Author Studio is free." },
  {
    q: "I write under more than one name.",
    a: "Claim each one. You’ll look after them all from the same account, and readers won’t see that they’re connected.",
  },
  {
    q: "Will readers find my personal account?",
    a: "No. You keep your own shelves and reviews as a reader, and we don’t show which account is behind an author’s page.",
  },
  {
    q: "Can I see who’s reading my books?",
    a: "You’ll see how many, never who. Readers’ shelves are their own, and so are their email addresses.",
  },
  {
    q: "What about reviews I don’t agree with?",
    a: "Reviews belong to the readers who wrote them, so authors can’t change, hide or remove them. If one breaks the rules, write to us.",
  },
];

const primary = "rounded-full bg-primary px-7 py-3.5 text-center font-semibold text-primary-text hover:opacity-90";
const secondary = "rounded-full border border-text/20 px-7 py-3.5 text-center font-semibold hover:border-accent hover:text-accent";

export default function ForAuthorsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-24 px-4 pb-24 sm:px-6">
        <section className="grid items-center gap-14 pt-14 sm:pt-20 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Booksyde for Authors</p>
            <h1 className="mt-5 text-balance font-display text-6xl leading-[0.95] tracking-tight sm:text-8xl">
              Your story deserves to be <em className="text-accent">discovered.</em>
            </h1>
            <Ornament className="mt-7" />
            <p className="mt-6 max-w-lg text-lg text-muted">
              Connect with readers, showcase your books, build your following and give your next release the attention it
              deserves.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/studio/claim" className={primary}>
                Claim your author profile
              </Link>
              <Link href="/studio" className={secondary}>
                Sign in to Author Studio
              </Link>
            </div>
          </div>
          <div aria-hidden className="mx-auto w-52 rotate-2 sm:w-64">
            <BookObject cover={<BookCover title="Your next book" author="Written by you" className="w-full" />} ribbon />
          </div>
        </section>

        <section className="flex flex-col gap-10">
          <SectionHeading numeral="i">What you get</SectionHeading>
          <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((o) => (
              <li key={o.title}>
                <h3 className="font-display text-3xl leading-tight">{o.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{o.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-10">
          <SectionHeading numeral="ii">How to claim your page</SectionHeading>
          <ol className="grid gap-10 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="border-t-2 border-highlight pt-5">
                <span aria-hidden className="font-display text-5xl italic leading-none text-highlight">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-display text-3xl leading-tight">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-3xl bg-green px-6 py-12 text-paper sm:px-12 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#E6C084]">The Founding Author Program</p>
          <h2 className="mt-4 max-w-2xl text-balance font-display text-5xl leading-none sm:text-6xl">
            Come in <em>early.</em>
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-paper/85">
            We’re looking for independent and self-published authors to help shape this. Founding Authors carry the title on
            their page, try new author tools first, and tell us what to build next. It’s free, and there’s nothing to sign.
          </p>
          <Link href="/studio/claim?founding=1" className="mt-8 inline-block rounded-full bg-paper px-7 py-3.5 font-semibold text-ink hover:opacity-90">
            Join the Founding Author Program
          </Link>
          <p className="mt-4 text-sm text-paper/75">
            Already verified? Write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>

        <section className="flex flex-col gap-10">
          <SectionHeading numeral="iii">Good to know</SectionHeading>
          <dl className="grid gap-x-12 gap-y-8 md:grid-cols-2">
            {questions.map(({ q, a }) => (
              <div key={q}>
                <dt className="text-lg font-semibold">{q}</dt>
                <dd className="mt-1.5 leading-relaxed text-muted">{a}</dd>
              </div>
            ))}
          </dl>
          <div>
            <Link href="/studio/claim" className={`inline-block ${primary}`}>
              Claim your author profile
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
