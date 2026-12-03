import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SUPPORT_EMAIL } from "@/lib/site";

/*
 * The privacy policy: the app's Privacy Policy URL in App Store Connect. Keep it
 * true to the code. If a new service starts handling readers' data, or the app
 * starts collecting something new, add it here (and update LAST_UPDATED).
 * What it reflects today:
 * - Supabase: accounts, profiles, reading activity, posts, and profile photos
 *   (the public "avatars" bucket).
 * - Supabase auth cookies on the website; theme and analytics id in localStorage.
 * - PostHog: website only, page views and clicks; signed-in readers are linked
 *   by username and email. Honours ?notrack. The apps send no analytics.
 * - Resend: the monthly "next read" email.
 * - Claude (Anthropic): reads book details to suggest starting moods. No reader data.
 */

const LAST_UPDATED = "November 29, 2026";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Booksyde collects, why, and the choices you have.",
  alternates: { canonical: "/privacy" },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-3xl leading-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-muted [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text">
        {children}
      </div>
    </section>
  );
}

const mail = (
  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent underline underline-offset-4">
    {SUPPORT_EMAIL}
  </a>
);

export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Privacy policy</p>
          <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
            Your reading is <em className="text-accent">yours.</em>
          </h1>
          <p className="mt-3 text-lg text-muted">
            Booksyde has no ads and never sells your reading history. Here’s what we collect, why, and what you can do
            about it. This covers the Booksyde website and the Booksyde app.
          </p>
          <p className="mt-3 text-sm text-muted">Last updated {LAST_UPDATED}</p>
        </header>

        <Section title="What we collect">
          <ul className="space-y-2">
            <li>
              <strong>Your account.</strong> Your email address and password (stored scrambled, so not even we can read
              it), to sign you in.
            </li>
            <li>
              <strong>Your profile.</strong> Your name, username, bio and colour, and a profile photo if you add one.
            </li>
            <li>
              <strong>Your reading.</strong> The books on your shelves, the page you’re on, the dates you started and
              finished, and the ratings, reviews and mood votes you give.
            </li>
            <li>
              <strong>What you share with others.</strong> Who you follow, the clubs you join and the posts you write in
              them.
            </li>
            <li>
              <strong>Books you import.</strong> If you bring a Goodreads export, we read the books, shelves and ratings
              from it into your account.
            </li>
            <li>
              <strong>How the website is used.</strong> On booksyde.co we count page views, searches and clicks so we
              can see what’s working. If you’re signed in, those are linked to your username and email. The apps don’t
              send any of this.
            </li>
          </ul>
        </Section>

        <Section title="Photos and your camera">
          <p>
            The app only uses your camera or photo library when you choose a picture for your bookplate, and only the
            photo you pick is uploaded. Profile photos can be seen by anyone who can see your profile.
          </p>
        </Section>

        <Section title="How we use it">
          <p>
            To run Booksyde: keep your shelves, show your profile and posts to the readers you’ve chosen, suggest books
            from what you’ve read, and send the emails you’ve asked for. We don’t show ads, we don’t sell or rent your
            information, and we don’t track you across other companies’ apps or websites.
          </p>
        </Section>

        <Section title="Who can see what">
          <ul className="space-y-2">
            <li>
              A <strong>public profile</strong> (the default) shows your name, username, bio, photo, shelves and reading
              activity to anyone.
            </li>
            <li>
              A <strong>private profile</strong> shows only your name, username, bio and photo. Readers have to ask to
              follow you, and only the ones you accept see the rest.
            </li>
            <li>
              <strong>Club posts</strong> are seen by the club’s members. A private club can’t be found by anyone else.
            </li>
            <li>
              <strong>Ratings and reviews</strong> count towards a book’s public rating, and reviews show on its page.
            </li>
          </ul>
        </Section>

        <Section title="Services that help us run Booksyde">
          <p>These companies handle data for us, only to provide their service:</p>
          <ul className="space-y-2">
            <li>
              <strong>Supabase</strong> stores your account, profile, reading and photos.
            </li>
            <li>
              <strong>Vercel</strong> hosts the website.
            </li>
            <li>
              <strong>Resend</strong> sends our emails.
            </li>
            <li>
              <strong>PostHog</strong> counts how the website is used.
            </li>
            <li>
              <strong>Anthropic</strong> helps suggest a book’s starting moods from its description. It only sees
              details about books, never anything about you.
            </li>
          </ul>
          <p>
            Book details and covers come from public sources like Open Library and Google Books. We don’t send them
            anything about you.
          </p>
        </Section>

        <Section title="Cookies">
          <p>
            The website uses cookies to keep you signed in. It also keeps a few things in your browser’s storage: your
            light or dark theme, and an identifier our analytics uses to count visits. To switch analytics off in your
            browser, visit{" "}
            <Link href="/?notrack" className="text-accent underline underline-offset-4">
              booksyde.co/?notrack
            </Link>{" "}
            once.
          </p>
        </Section>

        <Section title="Your choices">
          <ul className="space-y-2">
            <li>Edit your profile, shelves and posts, or make your profile private, at any time.</li>
            <li>Turn off the monthly email in your email settings, or with the link in any email.</li>
            <li>Ask us for a copy of your data, or to correct it, by writing to {mail}.</li>
            <li>
              Delete your account at any time from <em>Edit your bookplate</em>, in the app or on the website. That
              deletes your account and everything tied to it straight away: profile, photo, shelves, ratings, reviews,
              posts and follows. Clubs you run pass to another member, or are deleted if no one else is in them. If you
              can’t sign in, write to {mail} from the address on your account and we’ll delete it for you.
            </li>
          </ul>
        </Section>

        <Section title="Keeping it safe and how long we keep it">
          <p>
            Your data travels over encrypted connections, and each reader can only change their own things. We keep
            your information while you have an account. When you delete it, it’s removed from Booksyde straight away
            and from our providers’ backups when those expire.
          </p>
        </Section>

        <Section title="Children">
          <p>
            Booksyde isn’t meant for children under 13, and we don’t knowingly collect information from them. If you
            think a child has signed up, write to {mail} and we’ll delete the account.
          </p>
        </Section>

        <Section title="Changes and questions">
          <p>
            If we change this policy, we’ll update it here and change the date at the top. For anything else, write to{" "}
            {mail}.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
