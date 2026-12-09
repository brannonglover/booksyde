import { clubInvitePath, getClubInvitePreview } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Ornament, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { DEFAULT_INK } from "@/lib/inks";
import { createClient } from "@/lib/supabase/server";
import { JoinForm } from "./join-form";

/*
 * Where a club's invite link lands. Holding the link is what lets a reader see
 * (and join) a private club, so the page names the club, then asks them to
 * sign in if they haven't, and joins them with one tap.
 */

type Params = Promise<{ token: string }>;

// The token is a secret: keep these pages out of search results.
export const metadata: Metadata = { title: "Club invite", robots: { index: false, follow: false } };

export default function InvitePage({ params }: { params: Params }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <Suspense fallback={<div className="mx-auto my-16 h-64 w-full max-w-xl animate-pulse rounded-2xl bg-border/40" />}>
        <Invite params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}

async function Invite({ params }: { params: Params }) {
  await connection();
  const { token } = await params;
  const supabase = await createClient();
  const [{ data: auth }, club] = await Promise.all([
    supabase.auth.getUser(),
    getClubInvitePreview(supabase, token).catch(() => null),
  ]);

  if (!club) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-5xl leading-none">This invite doesn&rsquo;t work</h1>
        <p className="text-lg text-muted">
          The link may have been reset, or the club may have closed. Ask whoever sent it for a new one.
        </p>
        <Link href="/clubs" className="mt-4 font-semibold text-accent hover:underline">
          Browse open clubs
        </Link>
      </main>
    );
  }
  if (club.isMember) redirect(`/clubs/${club.slug}`);

  const ink = club.cover_color ?? DEFAULT_INK;
  const next = encodeURIComponent(clubInvitePath(token));
  return (
    <main
      className="flex flex-1 flex-col items-center px-4 py-16 sm:px-6 sm:py-20"
      style={{
        background: `linear-gradient(to bottom, color-mix(in oklab, ${ink} 14%, var(--bk-background)), var(--bk-background))`,
      }}
    >
      <div className="flex w-full max-w-xl flex-col items-center gap-5 text-center">
        <p
          className="text-xs font-semibold uppercase tracking-[0.3em]"
          style={{ color: `color-mix(in oklab, ${ink} 70%, var(--bk-text))` }}
        >
          {club.is_private ? "🔒 You’re invited to a private club" : "You’re invited to a book club"}
        </p>
        <h1 className="font-display text-5xl leading-none tracking-tight sm:text-6xl">{club.name}</h1>
        <Ornament />
        {club.description ? <p className="whitespace-pre-line text-lg text-muted">{club.description}</p> : null}
        <p className="text-sm text-muted">
          {club.memberCount} {club.memberCount === 1 ? "reader" : "readers"} so far
        </p>
        {auth.user ? (
          <JoinForm token={token} />
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Link
              href={`/sign-in?next=${next}`}
              className="rounded-full bg-primary px-6 py-2.5 font-semibold text-primary-text hover:opacity-90"
            >
              Sign in to join
            </Link>
            <p className="text-sm text-muted">
              New to Booksyde?{" "}
              <Link href={`/sign-up?next=${next}`} className="font-semibold text-accent hover:underline">
                Make a free account
              </Link>{" "}
              and you&rsquo;ll come straight back here.
            </p>
          </div>
        )}
        <a href={`booksyde:/${clubInvitePath(token)}`} className="text-sm font-semibold text-muted hover:text-accent">
          Have the Booksyde app? Open this invite there
        </a>
      </div>
    </main>
  );
}
