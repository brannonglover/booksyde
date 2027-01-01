import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SUPPORT_EMAIL } from "@/lib/site";

/*
 * The terms and house rules. Readers agree to them when they join (the line on sign-up and
 * sign-in, on the web and in the app), and App Review guideline 1.2 expects them to say that
 * objectionable content and abusive readers aren't tolerated. "Our rules" in the report
 * screens means the #rules section. Keep it true to what the code and the team do:
 * - Reporting and blocking: packages/shared/src/queries/safety.ts. Reports are emailed to support.
 * - Deleting an account: lib/account-deletion.ts.
 */

const LAST_UPDATED = "January 1, 2027";

export const metadata: Metadata = {
  title: "Terms and house rules",
  description: "The rules for posting on Booksyde, what happens when they’re broken, and what we each agree to.",
  alternates: { canonical: "/terms" },
};

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-24">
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

export default function TermsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Terms and house rules</p>
          <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
            Be good <em className="text-accent">company.</em>
          </h1>
          <p className="mt-3 text-lg text-muted">
            By joining or using Booksyde, on the website or in the app, you agree to what’s on this page.
          </p>
          <p className="mt-2 text-sm text-muted">Last updated {LAST_UPDATED}</p>
        </header>

        <Section id="rules" title="House rules">
          <p>
            Disagree about books as much as you like. We have <strong>no tolerance</strong> for abusive readers or
            objectionable content, anywhere on Booksyde: profiles, photos, reviews, clubs, posts and author updates.
            That means no:
          </p>
          <ul className="space-y-2">
            <li>
              <strong>Harassment.</strong> Bullying, threats, or sharing someone’s private information.
            </li>
            <li>
              <strong>Hate.</strong> Attacking people for who they are, such as their race, religion, disability, gender
              or sexuality.
            </li>
            <li>
              <strong>Sexual content.</strong> Talking about what’s in a book is fine. Pornography isn’t, and anything that
              sexualizes a child never is.
            </li>
            <li>
              <strong>Violence and self-harm.</strong> Threatening, praising or encouraging either.
            </li>
            <li>
              <strong>Spam and pretending.</strong> Scams, unwanted advertising, fake reviews, or posing as someone else.
            </li>
            <li>
              <strong>Anything illegal,</strong> including pirated books, or other people’s work posted without permission.
            </li>
          </ul>
        </Section>

        <Section title="If someone breaks them">
          <p>
            Use the ··· menu on a post, review or profile to report it or block the reader, and the Report link on an
            author’s update. You can also write to {mail}. We aim to look at every report within 24 hours.
          </p>
          <p>
            We may remove anything that breaks these rules, and suspend or close the account behind it. For something
            serious, we may do that without warning. If you think we got it wrong, write to us and we’ll look again.
          </p>
        </Section>

        <Section title="Your account">
          <p>
            You need to be at least 13 to have one. Keep your sign-in details to yourself, and tell us if you think someone
            else is using your account. You can delete it at any time from <em>Edit your bookplate</em>, in the app or on
            the website.
          </p>
        </Section>

        <Section title="What you post">
          <p>
            What you write and upload stays yours. You let us store it and show it on Booksyde to the people your settings
            allow, for as long as it’s here. Only post what you have the right to share.
          </p>
        </Section>

        <Section title="What to expect from us">
          <p>
            Booksyde is free, and we work to keep it running and correct. But it’s provided as it is: we can’t promise it
            will always be available or free of mistakes, and readers’ posts are their own views, not ours. As far as the
            law allows, we aren’t responsible for losses that come from using it. Nothing here takes away rights the law
            gives you.
          </p>
          <p>
            Please don’t try to break into Booksyde, overload it, or copy it in bulk. Apple’s standard license agreement
            also applies to the iPhone and iPad app.
          </p>
        </Section>

        <Section title="Changes and questions">
          <p>
            If we change these terms, we’ll update them here and change the date at the top. How we look after your
            information is in our{" "}
            <Link href="/privacy" className="text-accent underline underline-offset-4">
              privacy policy
            </Link>
            . For anything else, write to {mail}.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
