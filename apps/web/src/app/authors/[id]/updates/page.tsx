import { authorPath } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthorUpdateCard } from "@/components/author-updates";
import { FollowAuthorButton } from "@/components/follow-author-button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { VerifiedBadge } from "@/components/verified-badge";
import { getAuthorPage, getAuthorUpdates } from "@/lib/catalog";

/**
 * Everything an author has posted, newest first. Notices and news cards add
 * ?post=…, which puts that one at the top. (An #address wouldn't do: the list
 * arrives after the browser has looked for it.)
 */

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const author = await getAuthorPage((await params).id);
  if (!author) return { title: "Author not found" };
  return {
    title: `Updates from ${author.name}`,
    description: `What ${author.name} has been telling readers on Booksyde.`,
    alternates: { canonical: `${authorPath(author)}/updates` },
  };
}

export default function AuthorUpdatesPage(props: { params: Params; searchParams: Search }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
          <Updates {...props} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Updates({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ id }, { post }] = await Promise.all([params, searchParams]);
  const author = await getAuthorPage(id);
  if (!author) notFound();
  const updates = await getAuthorUpdates(author.id, 100);
  const asked = updates.find((u) => u.id === post);
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Updates</p>
          <h1 className="mt-3 text-balance font-display text-5xl leading-none">
            <Link href={authorPath(author)} className="hover:text-accent">
              {author.name}
            </Link>
            {author.is_verified ? <VerifiedBadge /> : null}
          </h1>
        </div>
        <FollowAuthorButton authorId={author.id} initialCount={author.followers_count} />
      </header>
      {post && !asked ? <p className="text-muted">That update isn’t up any more.</p> : null}
      {updates.length ? (
        <div className="flex flex-col gap-6">
          {asked ? <AuthorUpdateCard update={asked} author={author.name} highlight /> : null}
          {updates.filter((u) => u !== asked).map((u) => (
            <AuthorUpdateCard key={u.id} update={u} author={author.name} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-6 py-14 text-center text-muted">
          Nothing here at the moment. Follow {author.name} and we’ll tell you when there is.
        </p>
      )}
    </>
  );
}
