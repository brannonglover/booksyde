import { getMyAuthors, getMyClaims, type MyClaim } from "@booksyde/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireReader } from "@/lib/author-access";
import { AnswerForm } from "./answer-form";
import { StudioSkeleton } from "./studio-frame";

/*
 * The way in: straight to the reader's author when they have just the one and
 * nothing else going on, else their authors and claims.
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function StudioPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <StudioHome searchParams={searchParams} />
    </Suspense>
  );
}

async function StudioHome({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireReader("/studio");
  const [authors, claims, params] = await Promise.all([getMyAuthors(supabase), getMyClaims(supabase), searchParams]);
  const open = claims.filter((c) => c.status === "pending" || c.status === "needs_info");
  if (authors.length === 1 && !open.length) redirect(`/studio/${authors[0].id}`);
  const shown = claims.filter((c) => c.status !== "approved");

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Booksyde for Authors</p>
        <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
          Author <em className="text-accent">Studio</em>
        </h1>
        {authors.length + shown.length === 0 ? (
          <p className="mt-4 text-lg text-muted">
            Are you an author? Claim your page to add your photo, your story and your links, and to show readers it’s
            really you. It’s free.{" "}
            <Link href="/authors" className="text-accent underline underline-offset-4">
              See what’s included
            </Link>
          </p>
        ) : null}
      </header>

      {params.claimed ? (
        <p role="status" className="rounded-2xl border border-success/40 bg-success/10 px-5 py-4">
          <strong className="font-semibold">We’ve got it.</strong> Someone will look at it by hand, and we’ll email you either way.
        </p>
      ) : null}

      {authors.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-3xl">Your authors</h2>
          <ul className="flex flex-col gap-2">
            {authors.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/studio/${a.id}`}
                  className="flex items-center justify-between rounded-2xl border border-border bg-surface px-5 py-4 font-display text-2xl hover:border-accent"
                >
                  {a.name} <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {shown.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-3xl">Your claims</h2>
          <ul className="flex flex-col gap-3">
            {shown.map((c) => (
              <ClaimCard key={c.id} claim={c} />
            ))}
          </ul>
        </section>
      ) : null}

      <Link
        href="/studio/claim"
        className={
          authors.length + shown.length === 0
            ? "self-start rounded-full bg-primary px-7 py-3.5 font-semibold text-primary-text hover:opacity-90"
            : "self-start font-semibold text-accent underline underline-offset-4"
        }
      >
        {authors.length + shown.length === 0 ? "Claim your author page" : "Claim another author page"}
      </Link>
    </div>
  );
}

const STATUS: Record<MyClaim["status"], { label: string; line: string }> = {
  pending: { label: "With us", line: "We check each claim by hand and will email you when we’ve decided." },
  needs_info: { label: "We have a question", line: "Answer below and we’ll carry on." },
  approved: { label: "Approved", line: "" },
  rejected: { label: "Not verified", line: "We couldn’t confirm this one. You can claim it again if you have more to show us." },
  revoked: { label: "Ended", line: "You no longer manage this page. Write to support@booksyde.co if that’s a mistake." },
};

function ClaimCard({ claim }: { claim: MyClaim }) {
  const { label, line } = STATUS[claim.status];
  return (
    <li className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-2xl">{claim.authors?.name ?? claim.requested_name}</p>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{label}</p>
      </div>
      <p className="mt-1 text-sm text-muted">{line}</p>
      {claim.reviewer_message && claim.status !== "pending" ? (
        <blockquote className="mt-4 whitespace-pre-line border-l-2 border-highlight pl-4">{claim.reviewer_message}</blockquote>
      ) : null}
      {claim.status === "needs_info" ? <AnswerForm claimId={claim.id} /> : null}
    </li>
  );
}
