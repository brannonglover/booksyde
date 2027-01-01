import { bookSeries, getBookLinks, getMyBookRequests, getWork } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { BookForm, LinksForm } from "../../../book-form";
import { StudioFrame, StudioSkeleton } from "../../../studio-frame";

export const metadata: Metadata = { title: "Your book" };

type Params = Promise<{ author: string; work: string }>;

export default function StudioBookPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <StudioBook params={params} />
    </Suspense>
  );
}

async function StudioBook({ params }: { params: Params }) {
  const { author: authorId, work: workId } = await params;
  const { supabase, author, authors } = await requireAuthor(authorId, `/books/${workId}`);
  // Only their own: also what turns away a made-up id.
  if (!author.books.some((b) => b.id === workId)) notFound();
  const [work, links, requests] = await Promise.all([
    getWork(supabase, workId),
    getBookLinks(supabase, author.id, workId),
    getMyBookRequests(supabase, author.id),
  ]);
  if (!work) notFound();
  const series = bookSeries(work);
  const waiting = requests.some((r) => r.status === "pending" && r.kind === "correction" && r.work_id === workId);
  return (
    <StudioFrame author={author} authors={authors} section="/books">
      <div className="flex flex-col gap-14">
        <header>
          <Link href={`/studio/${author.id}/books`} className="text-sm font-semibold text-muted hover:text-accent">
            ← My books
          </Link>
          <h2 className="mt-3 text-balance font-display text-4xl">{work.title}</h2>
          <p className="mt-1 text-muted">
            {work.coming ? `${work.coming} · ` : ""}
            <Link href={`/books/${work.id}`} className="text-accent underline underline-offset-4">
              See its page
            </Link>
          </p>
        </header>

        <section className="flex flex-col gap-5">
          <div>
            <h3 className="font-display text-3xl">Where to buy or preorder</h3>
            <p className="mt-1 text-muted">Your shop, your publisher, signed copies. Shown on the book’s page as “From the author”.</p>
          </div>
          <LinksForm authorId={author.id} workId={work.id} links={links} />
        </section>

        <section className="flex flex-col gap-6 border-t border-border pt-10">
          <div>
            <h3 className="font-display text-3xl">Put something right</h3>
            <p className="mt-1 max-w-2xl text-muted">
              Every reader shares this page, so a librarian checks changes before they show. Ratings and reviews are the readers’ own.
            </p>
          </div>
          {waiting ? (
            <p className="rounded-2xl border border-border bg-surface px-5 py-4">
              We’re looking at the corrections you sent. To change them, withdraw that request in{" "}
              <Link href={`/studio/${author.id}/books`} className="text-accent underline underline-offset-4">
                My books
              </Link>{" "}
              first.
            </p>
          ) : (
            <BookForm
              authorId={author.id}
              authorName={author.name}
              workId={work.id}
              book={{
                title: work.title,
                subtitle: work.subtitle ?? "",
                description: work.description ?? "",
                release_date: work.release_date ?? "",
                release_confirmed: work.release_confirmed,
                isbn_13: work.editions.find((e) => e.isbn_13)?.isbn_13 ?? "",
                series_name: series?.name ?? "",
                series_position: series?.position?.toString() ?? "",
                cover_url: work.cover_url,
              }}
            />
          )}
        </section>
      </div>
    </StudioFrame>
  );
}
