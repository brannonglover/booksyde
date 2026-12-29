import { authorMediaUrl, authorPath, type BookLink, bookSeries, formatDay, getWork, searchCatalog, seriesEntry } from "@booksyde/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookCover } from "@/components/book-cover";
import { requireLibrarian } from "@/lib/author-access";
import { canImportBooks, findCatalogueMatch } from "@/lib/open-library-import";
import { ReviewBookForm } from "./review-book-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function BookRequestPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <BookRequest {...props} />
    </Suspense>
  );
}

async function BookRequest({ params, searchParams }: Props) {
  const [{ id }, { done }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const { supabase } = await requireLibrarian(`/admin/books/${id}`);
  const { data: r, error } = await supabase
    .from("catalog_requests")
    .select("*, authors ( id, name, slug, is_verified ), profiles ( username )")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!r) notFound();

  const open = r.status === "pending";
  const adding = r.kind === "new_book";
  const work = r.work_id ? await getWork(supabase, r.work_id) : null;
  const series = work ? bookSeries(work) : null;
  const lookalikes = open && adding ? await findLookalikes() : [];
  const date = (day: string | null, confirmed: boolean) => (day ? `${formatDay(day)} (${confirmed ? "confirmed" : "expected"})` : null);
  // For a correction still waiting, what it says now sits beside what they'd like.
  const before = open && !adding ? work : null;

  const rows: [string, string | null, string | null | undefined][] = [
    ["Title", r.title, before?.title],
    ["Subtitle", r.subtitle, before?.subtitle],
    ["Publication date", date(r.release_date, r.release_confirmed), before && (date(before.release_date, before.release_confirmed) ?? before.first_published_year?.toString())],
    ["ISBN", r.isbn_13, before?.editions.flatMap((e) => e.isbn_13 ?? []).join(", ")],
    ["Series", r.series_name ? seriesEntry({ name: r.series_name, position: r.series_position }) : null, before && series ? seriesEntry(series) : null],
    ["Description", r.description, before?.description],
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">{adding ? "New book" : "Correction"}</p>
          <h1 className="mt-3 text-balance font-display text-5xl leading-none">{work?.title ?? r.title}</h1>
          <p className="mt-3 text-muted">
            From{" "}
            <Link href={authorPath(r.authors)} className="text-accent underline underline-offset-4">
              {r.authors.name}
            </Link>{" "}
            (@{r.profiles.username}) · {formatDay(r.created_at)}
            {work ? (
              <>
                {" "}
                ·{" "}
                <Link href={`/books/${work.id}`} className="text-accent underline underline-offset-4">
                  Its page
                </Link>
              </>
            ) : null}
          </p>
        </header>
        {done ? (
          <p role="status" className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm">
            Saved. {done === "emailed" ? "We’ve emailed them." : "The email didn’t go out, but they’ll see it in Author Studio."}
          </p>
        ) : null}

        {r.cover_path || before ? (
          <div className="flex flex-wrap gap-6">
            {r.cover_path ? (
              <figure>
                <BookCover title={r.title ?? work?.title ?? ""} author={r.authors.name} src={authorMediaUrl(supabase, r.cover_path)} className="w-40" />
                <figcaption className="mt-2 text-sm text-muted">Their cover</figcaption>
              </figure>
            ) : null}
            {before ? (
              <figure>
                <BookCover title={before.title} author={r.authors.name} src={before.cover_url} color={before.cover_color} className="w-40" />
                <figcaption className="mt-2 text-sm text-muted">The cover now</figcaption>
              </figure>
            ) : null}
          </div>
        ) : null}

        <dl className="grid gap-5 [overflow-wrap:anywhere]">
          {rows
            .filter(([, asked]) => asked)
            .map(([label, asked, now]) => (
              <Fact key={label} label={label}>
                {now ? <del className="mb-1 block text-muted decoration-accent/50">{now}</del> : null}
                {asked}
              </Fact>
            ))}
          {(r.links as BookLink[]).length ? (
            <Fact label="Shop links">
              {(r.links as BookLink[]).map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="block text-accent underline underline-offset-4">
                  {l.label}: {l.url}
                </a>
              ))}
            </Fact>
          ) : null}
          {r.note ? <Fact label="Their note">{r.note}</Fact> : null}
          {!open && r.reviewer_message ? <Fact label="We wrote">{r.reviewer_message}</Fact> : null}
        </dl>
      </div>
      {open ? <ReviewBookForm requestId={r.id} adding={adding} lookalikes={lookalikes} /> : null}
    </div>
  );

  /** Books we hold that this might be: the importer's own match first, then whatever has the ISBN, then a search. */
  async function findLookalikes() {
    const title = r!.title!;
    const isbns = r!.isbn_13 ? [r!.isbn_13] : [];
    const [match, holder, found] = await Promise.all([
      canImportBooks ? findCatalogueMatch({ title, authors: [r!.authors.name], isbns }).catch(() => null) : null,
      isbns.length ? supabase.from("editions").select("works ( id, title )").in("isbn_13", isbns).maybeSingle() : null,
      searchCatalog(supabase, { q: title, limit: 5 }).catch(() => []),
    ]);
    const books = [
      ...(match ? [{ id: match.id, title: match.title, by: match.authors.join(" & "), why: "looks like this book" }] : []),
      ...(holder?.data?.works ? [{ ...holder.data.works, by: "", why: "has this ISBN" }] : []),
      ...found.map((b) => ({ id: b.id, title: b.title, by: b.work_contributors.map((c) => c.authors.name).join(" & "), why: "" })),
    ];
    return books.filter((b, i) => books.findIndex((x) => x.id === b.id) === i);
  }
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-line">{children}</dd>
    </div>
  );
}
