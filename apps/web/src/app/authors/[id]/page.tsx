import { authorPath, type AuthorPage as Author, formatRating } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthorHero, FeaturedBook } from "@/components/author-hero";
import { AuthorUpdateCard } from "@/components/author-updates";
import { BookCover } from "@/components/book-cover";
import { CountAuthorView } from "@/components/count-author-view";
import { FollowAuthorButton } from "@/components/follow-author-button";
import { JsonLd } from "@/components/json-ld";
import { NewsCard } from "@/components/news";
import { PromoVisit } from "@/components/promo-visit";
import { ShareAuthorButton } from "@/components/share-author-button";
import { ShelfBook } from "@/components/shelf-book";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getAuthorPage, getAuthorStories, getAuthorUpdates } from "@/lib/catalog";
import { authorJsonLd } from "@/lib/seo";

/*
 * An author's page: who they are, a Follow button for hearing about their new
 * books and news, what's new from them, and the books of theirs we hold.
 * Cached for everyone; the follow state loads in the browser. A verified
 * author's own photo, words, links and featured book show here (see getAuthor),
 * and their page also answers to a readable address, /authors/their-name.
 */

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const author = await getAuthorPage(id);
  if (!author) return { title: "Author not found" };
  const description = author.bio?.split("\n")[0] ?? `Books by ${author.name} on Booksyde.`;
  return {
    title: author.name,
    description,
    alternates: { canonical: authorPath(author) },
    openGraph: {
      type: "profile",
      siteName: "Booksyde",
      url: authorPath(author),
      title: author.name,
      description,
      images: author.photo_url ? [{ url: author.photo_url, alt: author.name }] : undefined,
    },
  };
}

export default function AuthorPage({ params }: { params: Params }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <Suspense fallback={<AuthorSkeleton />}>
        <AuthorDetail params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}

async function AuthorDetail({ params }: { params: Params }) {
  const { id } = await params;
  const author = await getAuthorPage(id);
  if (!author) notFound();
  const n = author.books.length;
  const out = author.books.filter((b) => !b.coming);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
      <JsonLd data={authorJsonLd(author)} />
      <CountAuthorView authorId={author.id} />
      <PromoVisit page="author" />
      <AuthorHero author={author} books={n}>
        <div className="flex flex-wrap items-start justify-center gap-3 sm:justify-start">
          <FollowAuthorButton authorId={author.id} initialCount={author.followers_count} />
          <ShareAuthorButton authorId={author.id} name={author.name} path={authorPath(author)} location="author" />
        </div>
        <p className="max-w-md text-sm text-muted">Follow to hear about {author.name}&rsquo;s new books and news.</p>
      </AuthorHero>

      {author.featured ? <FeaturedBook book={author.featured} author={author.name} /> : null}

      {author.is_verified ? (
        <Suspense fallback={null}>
          <AuthorUpdates author={author} />
        </Suspense>
      ) : null}

      <Suspense fallback={null}>
        <AuthorNews id={author.id} />
      </Suspense>

      {author.upcoming.length ? (
        <section aria-labelledby="coming-up" className="flex flex-col gap-6">
          <h2 id="coming-up" className="border-b border-border pb-4 font-display text-4xl leading-none sm:text-5xl">
            Coming up
          </h2>
          <BookGrid books={author.upcoming} author={author.name} />
        </section>
      ) : null}

      <section aria-labelledby="books" className="flex flex-col gap-6">
        <h2 id="books" className="border-b border-border pb-4 font-display text-4xl leading-none sm:text-5xl">
          Books by {author.name}
        </h2>
        {out.length === 0 ? (
          <p className="text-muted">{n ? "Nothing out yet, but not long to wait." : "None of their books are on Booksyde yet."}</p>
        ) : (
          <BookGrid books={out} author={author.name} />
        )}
      </section>

      {!author.is_verified && !author.death_date ? (
        <p className="border-t border-border pt-6 text-sm text-muted">
          Are you {author.name}?{" "}
          <Link href={`/studio/claim?author=${author.id}`} rel="nofollow" className="font-semibold text-accent underline underline-offset-4">
            Claim this page
          </Link>{" "}
          to add your photo, your story and your links.
        </p>
      ) : null}
    </main>
  );
}

function BookGrid({ books, author }: { books: Author["books"]; author: string }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {books.map((b) => (
        <li key={b.id}>
          <ShelfBook workId={b.id} title={b.title} linkClassName="group block">
            <span className="block transition duration-300 group-hover:-translate-y-1.5">
              <BookCover
                title={b.title}
                author={author}
                src={b.cover_url}
                color={b.cover_color}
                sizes="(min-width: 1024px) 160px, (min-width: 640px) 30vw, 45vw"
              />
            </span>
            <span className="mt-3 block font-display text-lg leading-tight group-hover:text-accent">{b.title}</span>
            <span className="block text-xs text-muted">
              {[b.coming ?? b.first_published_year, b.ratings_count > 0 ? `★ ${formatRating(Number(b.avg_rating))}` : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </ShelfBook>
        </li>
      ))}
    </ul>
  );
}

/** The latest from the author themself; the rest are a page of their own. */
async function AuthorUpdates({ author }: { author: Author }) {
  const updates = await getAuthorUpdates(author.id, 3);
  if (!updates.length) return null;
  return (
    <section aria-labelledby="updates" className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
        <h2 id="updates" className="font-display text-4xl leading-none sm:text-5xl">
          From {author.name}
        </h2>
        {updates.length > 2 ? (
          <Link href={`${authorPath(author)}/updates`} className="shrink-0 text-sm font-semibold text-accent hover:underline">
            All updates →
          </Link>
        ) : null}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {updates.slice(0, 2).map((u) => (
          <AuthorUpdateCard key={u.id} update={u} author={author.name} />
        ))}
      </div>
    </section>
  );
}

async function AuthorNews({ id }: { id: string }) {
  const items = await getAuthorStories(id);
  if (!items.length) return null;
  // "Coming Jan 14" turns to "Out Jan 14" on the day, so the date is today's, not the cache's.
  await connection();
  const now = new Date();
  return (
    <section aria-labelledby="author-news" className="flex flex-col gap-6">
      <h2 id="author-news" className="border-b border-border pb-4 font-display text-4xl leading-none sm:text-5xl">
        What&rsquo;s new
      </h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <NewsCard key={item.id} item={item} now={now} location="author" />
        ))}
      </div>
    </section>
  );
}

function AuthorSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-8 px-4 pt-12 sm:flex-row sm:items-start sm:px-6 sm:pt-16">
      <div className="size-40 shrink-0 animate-pulse rounded-full bg-border/60 sm:size-48" />
      <div className="flex w-full flex-col items-center gap-4 sm:items-start">
        <div className="h-3 w-24 animate-pulse rounded bg-border/60" />
        <div className="h-14 w-2/3 animate-pulse rounded bg-border/60" />
        <div className="h-10 w-40 animate-pulse rounded-full bg-border/60" />
      </div>
    </main>
  );
}
