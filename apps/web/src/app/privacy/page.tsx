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
 * - A "been here before" cookie (lib/visitor.ts), so the bot check on search can skip readers.
 * - Supabase auth cookies on the website; theme and analytics id in localStorage.
 * - Sign-in: email codes, passwords, Sign in with Apple and Sign in with Google
 *   (name, email and photo only; Google's Limited Use wording is required for its review).
 * - PostHog: website page views, clicks and session recordings (typed text hidden),
 *   and the app's screens and actions; signed-in readers are linked by id and email.
 *   The app also records sessions (apps/mobile/src/lib/analytics.ts): text, readers' photos and their
 *   year-in-books picture are masked; covers and authors' pictures aren't. No switch in the app, and
 *   deleting an account doesn't delete them from PostHog.
 *   Honours ?notrack. Also the optional "how did you find Booksyde?" answer.
 * - Meta Pixel + Conversions API: only for visitors who arrived from our Facebook/Instagram
 *   ads (lib/meta.ts): page views, App Store hand-off, sign-up start, and a new account
 *   (hashed email and id). Honours ?notrack.
 * - Resend: the monthly "next read" email, letters about author claims, release reminders and (opt-in) news from followed authors.
 * - Author claims (author_claims): evidence seen by the claimant and admins only; author pages'
 *   pictures are in the public "author-media" bucket. Book requests (catalog_requests) are seen
 *   by the sender and librarians.
 * - Author updates (author_announcements) are public. Reports of them (announcement_reports) are
 *   seen by admins only. Notices (notifications) and release reminders are private to the reader;
 *   notices go after 180 days.
 * - author_views_daily, work_buy_clicks_daily, author_promo_visits_daily: totals per day, nothing about who.
 * - Authors' own links: the booksyde_from cookie (lib/referral-cookie.ts) for 30 days, and if the visitor
 *   joins, which author's link it was (author_referrals). Authors only see how many. Their Insights page
 *   is totals, and doesn't split a book's shelves until five readers have it (author_insights).
 * - Bookshop.org (website and app) and Amazon (website only): affiliate links on book pages.
 *   Nothing is sent unless a reader follows one.
 * - Claude (Anthropic): reads book details to suggest starting moods, and the text of searches put
 *   to the librarian (lib/tip-of-tongue.ts). No reader identity.
 */

const LAST_UPDATED = "January 1, 2027";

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
              <strong>Your account.</strong> Your email address, to sign you in, and your password if you set one
              (stored scrambled, so not even we can read it). If you join with Apple or Google, we get the details
              described under <em>Signing in with Apple or Google</em> below.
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
              <strong>Author pages.</strong> If you claim an author’s page, the links, email address and notes you send
              to show it’s you. Only the people at Booksyde who check claims see them. What you then add to the page (photo,
              biography, links) is public, but we don’t show readers which account is behind it. Books and corrections you
              send are seen by our librarians, and by everyone once they’re added to the catalogue. Updates you publish are
              public.
            </li>
            <li>
              <strong>Notifications and reminders.</strong> The books you ask us to tell you about, and the notices we put in
              your inbox. Only you see them, and notices are deleted after 180 days. Authors see how many people follow
              them, never who asked for a reminder.
            </li>
            <li>
              <strong>Reports.</strong> If you report an author’s update, your reason and anything you add. Only the people
              at Booksyde who look into it see that, not the author.
            </li>
            <li>
              <strong>Daily totals.</strong> We count how often each author’s page is opened and each book’s shop links are
              followed. These are plain numbers for the day, with nothing about who was looking.
            </li>
            <li>
              <strong>What authors see.</strong> Authors who’ve claimed their page can see totals: how many people follow
              them, visit their page, and have their books on a shelf. They never see who, and a book’s shelves aren’t
              told apart until at least five readers have it. Those totals include private profiles.
            </li>
            <li>
              <strong>Links from authors.</strong> Authors can share links and QR codes to their pages here. If you follow
              one and then join, we keep a note of whose it was. The author sees how many readers they’ve brought, not that
              you were one of them.
            </li>
            <li>
              <strong>How Booksyde is used.</strong> On booksyde.co we count page views, searches and clicks, and
              record some visits (where you scrolled and clicked, with anything you type hidden) so we can see where
              people get stuck. In the app we count which screens you open and what you do, like shelving a book or
              searching, along with your app version and the kind of phone. If you’re signed in, this is linked to your
              account and email.
            </li>
            <li>
              <strong>Recordings of the app.</strong> Newer versions of the app also record how it’s used: what the
              screen looks like as you go, and where you tap, so we can see where people get stuck. The app’s text,
              anything you type and readers’ profile photos are hidden. Book covers and authors’ pictures aren’t, so a
              recording can show which books you looked at. Your camera and microphone are never recorded. If you’re
              signed in, recordings are linked to your account and email. We never use them for advertising.
            </li>
            <li>
              <strong>Searches that find nothing.</strong> If you’re signed in and we don’t have the book you searched
              for, we keep what you typed so we can add it, and may tell you once when it arrives, by email or with a
              note on the app’s home screen.
            </li>
            <li>
              <strong>How you found us.</strong> If you answer the optional “How did you find Booksyde?” question when
              you join, we keep your answer to see which places bring readers in.
            </li>
          </ul>
        </Section>

        <Section title="Signing in with Apple or Google">
          <p>
            You can join and sign in with an emailed code, a password, Sign in with Apple, or Sign in with Google.
          </p>
          <ul className="space-y-2">
            <li>
              <strong>From Google</strong> we receive only your name, email address and profile photo, which Google
              shares when you choose to sign in. We don’t ask for, and can’t see, your Gmail, contacts, calendar, files
              or anything else in your Google account.
            </li>
            <li>
              <strong>From Apple</strong> we receive your name (the first time only) and either your email address or
              a private relay address that forwards to it, if you choose Hide My Email.
            </li>
            <li>
              We use these details only to create and sign in to your account, fill in your profile’s name and photo
              (which you can change), and email you about your account. We don’t sell them or use them for ads, and
              share them only with the services below that run Booksyde.
            </li>
            <li>
              Booksyde’s use and transfer of information received from Google APIs adheres to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                className="text-accent underline underline-offset-4"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </li>
            <li>
              Deleting your Booksyde account deletes these details too. You can also remove Booksyde’s access from your
              Google account (myaccount.google.com → Security → Your connections to third-party apps) or your Apple
              account (Settings → your name → Sign in with Apple).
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
            from what you’ve read, and send the emails you’ve asked for. We don’t show ads, and we don’t sell or rent your
            information. We advertise Booksyde on Facebook and Instagram; if you came to us from one of those ads, we
            let Meta know when you visit pages and if you join, as described below. Otherwise we don’t share what you do
            here with other companies’ apps or websites.
          </p>
          <p>
            Book pages link to Bookshop.org and, on the website, Amazon. We’re an affiliate of both: if you follow a link
            and buy something, we may earn a commission. The shop can tell you came from Booksyde, but we don’t send it
            your name, email or shelves. What you do there is covered by its own privacy policy.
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
              <strong>Supabase</strong> stores your account, profile, reading and photos, and handles signing in
              (including with Apple and Google).
            </li>
            <li>
              <strong>Vercel</strong> hosts the website.
            </li>
            <li>
              <strong>Resend</strong> sends our emails.
            </li>
            <li>
              <strong>PostHog</strong> counts how the website and the app are used, and stores the recordings of
              website visits and of the app.
            </li>
            <li>
              <strong>Meta</strong> (Facebook and Instagram), only if you arrived from one of our ads there: we tell it
              which pages you visit, and if you join, that a new account was made, with a scrambled (hashed) copy of
              your email so it can match you to the ad. This tells our ads who to reach. Nothing about your reading or
              shelves is sent, and visitors who didn’t come from our ads never load Meta’s code.
            </li>
            <li>
              <strong>Anthropic</strong> helps suggest a book’s starting moods from its description, and answers when you
              ask our librarian. If you’re signed in and a search describes a book we can’t find, or the kind of book
              you’d like, the librarian is asked automatically. Anthropic sees the words you searched for and any mood or
              genre you picked, not who you are.
            </li>
          </ul>
          <p>
            Book details and covers come from public sources like Open Library and Google Books. We don’t send them
            anything about you.
          </p>
        </Section>

        <Section title="Cookies">
          <p>
            The website uses cookies to keep you signed in, and one to remember that you’ve been here before, so our check
            for bots doesn’t interrupt your searches. If you follow an author’s own link, another remembers which author
            for 30 days, in case you join. It also keeps a few things in your browser’s storage: your light
            or dark theme, and an identifier our analytics uses to count visits. If you came from one of our Facebook or
            Instagram ads, Meta’s code also sets its own cookies. To switch analytics, Meta’s code and visit
            recording off in your browser, visit{" "}
            <Link href="/?notrack" className="text-accent underline underline-offset-4">
              booksyde.co/?notrack
            </Link>{" "}
            once.
          </p>
        </Section>

        <Section title="Your choices">
          <ul className="space-y-2">
            <li>Edit your profile, shelves and posts, or make your profile private, at any time.</li>
            <li>Turn off the monthly email, and emails about books you searched for, in your notification settings or with the link in
              either email. A note in the app goes away when you open or dismiss it.</li>
            <li>Choose what goes in your notifications, and turn off release reminders and author news by email, in the same
              place.</li>
            <li>Ask us for a copy of your data, or to correct it, by writing to {mail}.</li>
            <li>
              Ask us to delete recordings linked to your account, by writing to {mail}. Deleting your account doesn’t
              remove these by itself, so tell us if you’d like them gone too. The app doesn’t have a switch for
              recordings yet; on the website, see Cookies above.
            </li>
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
