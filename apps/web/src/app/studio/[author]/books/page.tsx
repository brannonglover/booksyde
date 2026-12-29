import { formatDay, getMyBookRequests, type MyBookRequest } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookCover } from "@/components/book-cover";
import { requireAuthor } from "@/lib/author-access";
import { withdrawRequest } from "../../book-actions";
import { StudioFrame, StudioSkeleton } from "../../studio-frame";

export const metadata: Metadata = { title: "My books" };

type Props = { params: Promise<{ author: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function MyBooksPage(props: Props) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <MyBooks {...props} />
    </Suspense>
  );
}

async function MyBooks({ params, searchParams }: Props) {
  const [{ author: id }, { sent }] = await Promise.all([params, searchParams]);
  const { supabase, author, authors } = await requireAuthor(id, "/books");
  const requests = await getMyBookRequests(supabase, author.id);
  const out = author.books.filter((b) => !b.coming);
  return (
    <StudioFrame author={author} authors={authors} section="/books">
      <div className="flex flex-col gap-12">
        {sent ? (
          <p role="status" className="rounded-2xl border border-success/40 bg-success/10 px-5 py-4">
            <strong className="font-semibold">Sent.</strong> A librarian checks each one by hand, and we’ll email you either way.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-muted">
            Open a book to add shop links or put something right. Missing one, or have one on the way? Tell us about it.
          </p>
          <Link href={`/studio/${author.id}/books/new`} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
            Add a book
          </Link>
        </div>

        {requests.length ? (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-3xl">Your requests</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {requests.map((r) => (
                <Request key={r.id} request={r} authorId={author.id} />
              ))}
            </ul>
          </section>
        ) : null}

        {author.upcoming.length ? <Shelf title="Coming up" books={author.upcoming} /> : null}
        {out.length ? <Shelf title="Published" books={out} /> : null}
        {author.books.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-5 py-10 text-center text-muted">
            None of your books are on Booksyde yet. Add your first and readers can start shelving it.
          </p>
        ) : null}
      </div>
    </StudioFrame>
  );

  function Shelf({ title, books }: { title: string; books: typeof author.books }) {
    return (
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-3xl">{title}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {books.map((b) => (
            <li key={b.id}>
              <Link href={`/studio/${author.id}/books/${b.id}`} className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent">
                <BookCover title={b.title} author={author.name} src={b.cover_url} color={b.cover_color} sizes="56px" className="w-14 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-display text-xl leading-tight group-hover:text-accent">{b.title}</span>
                  <span className="block text-sm text-muted">{b.coming ?? b.first_published_year}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }
}

const STATUS: Record<MyBookRequest["status"], string> = { pending: "With us", approved: "Done", rejected: "Not changed", withdrawn: "Withdrawn" };

function Request({ request: r, authorId }: { request: MyBookRequest; authorId: string }) {
  const title = r.works?.title ?? r.title;
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p>
          <span className="font-semibold">{title}</span>{" "}
          <span className="text-sm text-muted">
            · {r.kind === "new_book" ? "New book" : "Correction"} · {formatDay(r.decided_at ?? r.created_at)}
          </span>
        </p>
        <span className="flex items-baseline gap-4">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{STATUS[r.status]}</span>
          {r.status === "pending" ? (
            <form action={withdrawRequest}>
              <input type="hidden" name="authorId" value={authorId} />
              <input type="hidden" name="requestId" value={r.id} />
              <button className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-accent">
                Withdraw<span className="sr-only"> your request about {title}</span>
              </button>
            </form>
          ) : null}
        </span>
      </div>
      {r.reviewer_message ? (
        <blockquote className="mt-3 whitespace-pre-line border-l-2 border-highlight pl-4 text-sm">{r.reviewer_message}</blockquote>
      ) : null}
    </li>
  );
}
