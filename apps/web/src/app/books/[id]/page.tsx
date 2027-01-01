import { authorPath, type BookSeries, isAuthorMedia, bookSeries, bookshopUrl, bookVibe, compactCount, formatDay, formatRating, linksFromAuthors, ratingVerdict, seriesEntry, seriesLabel } from "@booksyde/shared";
import { genreColor } from "@booksyde/theme";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { BookCover } from "@/components/book-cover";
import { MoodVote } from "@/components/mood-vote";
import { PromoVisit } from "@/components/promo-visit";
import { Bookshelf } from "@/components/bookshelf";
import { ReviewBody } from "@/components/review-body";
import { ReminderButton } from "@/components/reminder-button";
import { Hideable, SafetyMenu, SafetyProvider } from "@/components/safety-menu";
import { ShelfButton } from "@/components/shelf-button";
import { YourReview } from "@/components/your-review";
import { Ornament, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ShelfBook } from "@/components/shelf-book";
import { Stars } from "@/components/stars";
import { JsonLd } from "@/components/json-ld";
import { VerifiedBadge } from "@/components/verified-badge";
import { amazonUrl } from "@/lib/amazon";
import { ShopLink } from "@/components/shop-link";
import { bookIsIndexable, bookJsonLd } from "@/lib/seo";
import { getBook, getBookCommunity, getMoods, getSeriesBooks, getSimilarBooks } from "@/lib/catalog";

/*
 * A book page laid out like a book: a title page, then chapters —
 * the vibe, the marginalia (reviews), the catalogue card (details) — and an
 * epilogue of books shelved nearby.
 */

type Params = Promise<{ id: string }>;
type Book = NonNullable<Awaited<ReturnType<typeof getBook>>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const book = await getBook(id);
  if (!book) return { title: "Book not found" };
  const author = authorsOf(book)[0]?.name;
  const title = author ? `${book.title} by ${author}` : book.title;
  const description = book.description?.split("\n")[0];
  return {
    title,
    description,
    alternates: { canonical: `/books/${book.id}` },
    // Bare catalogue entries stay out of the index until they have a description or readers.
    robots: bookIsIndexable(book) ? undefined : { index: false, follow: true },
    openGraph: {
      type: "book",
      siteName: "Booksyde",
      url: `/books/${book.id}`,
      title,
      description,
      images: book.cover_url ? [{ url: book.cover_url, alt: `Cover of ${title}` }] : undefined,
    },
  };
}

export default function BookPage({ params }: { params: Params }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <Suspense fallback={<BookSkeleton />}>
        <BookDetail params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}

// ---------------------------------------------------------------------------

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const formatLabels: Record<string, string> = {
  hardcover: "Hardcover",
  paperback: "Paperback",
  mass_market: "Mass market",
  ebook: "Ebook",
  audiobook: "Audiobook",
  other: "Edition",
};
const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function plural(n: number, word: string) {
  return `${compactCount(n)} ${word}${n === 1 ? "" : "s"}`;
}

function authorsOf(book: Book) {
  return [...book.work_contributors]
    .filter((c) => c.role === "author" && c.authors)
    .sort((a, b) => a.position - b.position)
    .map((c) => c.authors!);
}

/** "Austen, Jane": how a card catalogue files an author. */
function catalogueName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length < 2 ? name : `${parts.at(-1)}, ${parts.slice(0, -1).join(" ")}`;
}

function ChapterHeading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <header className="flex flex-col items-center gap-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">{kicker}</p>
      <h2 className="font-display text-5xl leading-none sm:text-6xl">{title}</h2>
      <Ornament className="mt-1" />
    </header>
  );
}

async function BookDetail({ params }: { params: Params }) {
  const { id } = await params;
  const book = await getBook(id);
  if (!book) notFound();

  const authors = authorsOf(book);
  const authorNames = authors.map((a) => a.name).join(" & ") || "Unknown author";
  const vibe = bookVibe(book.work_tags);
  const moodTags = await getMoods();
  const vibeSide = vibe.pace !== null || vibe.tropes.length > 0;
  const editions = [...book.editions].sort((a, b) => (b.page_count ?? 0) - (a.page_count ?? 0));
  const main = editions.find((e) => e.isbn_13) ?? editions[0];
  const paragraphs = (book.description ?? "").split(/\n{2,}/).filter(Boolean);
  const tint = book.cover_color ?? "var(--bk-green)";
  const avg = Number(book.avg_rating);
  const series = bookSeries(book);

  return (
    <main className="flex flex-1 flex-col">
      <JsonLd data={bookJsonLd(book, authors)} />
      <PromoVisit page="book" />
      {/* Title page */}
      <section
        className="peer/hero relative overflow-x-clip border-b border-border"
        style={{
          background: `radial-gradient(60% 70% at 50% 45%, color-mix(in oklab, ${tint} 22%, transparent), transparent 70%), linear-gradient(to bottom, color-mix(in oklab, ${tint} 9%, var(--bk-background)), var(--bk-background))`,
        }}
      >
        {/* Wide screens: the title page sits between two notes in the margins. When a
            book has neither note, the middle column widens so the title can grow. */}
        <div className="mx-auto grid w-full max-w-[96rem] items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:py-20 xl:grid-cols-[1fr_minmax(0,56rem)_1fr] 2xl:grid-cols-[1fr_minmax(0,64rem)_1fr] xl:has-[aside_a]:grid-cols-[1fr_minmax(0,46rem)_1fr] 2xl:has-[aside_a]:grid-cols-[1fr_minmax(0,52rem)_1fr]">
          <aside className="hidden justify-end xl:flex">
            <Suspense fallback={null}>
              <MarginNote id={book.id} />
            </Suspense>
          </aside>

          {/* The cover sits beside the title; on phones they stack. */}
          <div className="flex flex-col items-center gap-10 text-center sm:flex-row sm:items-center sm:justify-center sm:gap-12 2xl:gap-16 sm:text-left">
            <BookCover
              title={book.title}
              author={authorNames}
              src={book.cover_url}
              color={book.cover_color}
              sizes="(min-width: 1536px) 384px, (min-width: 1024px) 320px, 256px"
              priority
              className="w-52 shrink-0 -rotate-[1.5deg] sm:w-56 md:w-64 lg:w-80 2xl:w-96"
            />

            <div className="@container flex w-full min-w-0 flex-col items-center sm:w-auto sm:flex-1 sm:items-start">
              {vibe.genres.length > 0 ? (
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
                  {vibe.genres.map((g) => g.name).join(" · ")}
                </p>
              ) : null}
              <h1 className="mt-4 text-balance font-display text-5xl leading-[0.95] tracking-tight sm:text-[clamp(2.75rem,14cqi,6.5rem)]">
                {book.title}
              </h1>
              {book.subtitle ? <p className="mt-2 font-display text-xl italic text-muted">{book.subtitle}</p> : null}
              {series ? <SeriesTag series={series} /> : null}
              <p className="mt-5 font-display text-2xl italic">
                by{" "}
                {authors.length === 0
                  ? authorNames
                  : authors.map((a, i) => (
                      <span key={a.id}>
                        {i > 0 ? " & " : null}
                        <Link
                          href={authorPath(a)}
                          className="underline decoration-border decoration-1 underline-offset-4 transition hover:text-accent hover:decoration-accent"
                        >
                          {a.name}
                        </Link>
                        {a.is_verified ? <VerifiedBadge /> : null}
                      </span>
                    ))}
                {book.first_published_year && !book.coming ? (
                  <span className="ml-2 align-middle text-xs font-semibold not-italic uppercase tracking-[0.22em] text-muted">
                    · {book.first_published_year}
                  </span>
                ) : null}
              </p>
              {book.coming ? (
                <p className="mt-4 rounded-full border border-highlight/50 bg-highlight/10 px-4 py-1.5 text-sm font-semibold">{book.coming}</p>
              ) : null}

              <Suspense fallback={<div className="mt-6 h-6 w-64 animate-pulse rounded bg-border/60" />}>
                <TitlePageStats id={book.id} avg={avg} />
              </Suspense>

              <div className="mt-8 w-full max-w-sm">
                <ShelfButton workId={book.id} />
                {book.coming ? <ReminderButton workId={book.id} title={book.title} /> : null}
                <BuyLinks workId={book.id} title={book.title} author={authors[0]?.name} isbn={book.bookshop_isbn} coming={Boolean(book.coming)} fromAuthors={linksFromAuthors(book)} />
                <YourReview workId={book.id} />
              </div>
            </div>
          </div>

          <aside className="hidden justify-start drop-shadow-[0_18px_22px_rgba(31,27,22,0.35)] xl:flex">
            <ReadingForecast vibe={vibe} />
          </aside>
        </div>
      </section>

      {/* The blurb runs the width of the title page's middle column, narrowing with it
          when the hero has a margin note. */}
      {paragraphs.length > 0 ? (
        <section className="mx-auto w-full max-w-[96rem] px-4 pb-16 pt-10 sm:px-6 xl:[--blurb:56rem] 2xl:[--blurb:64rem] xl:peer-has-[aside_a]/hero:[--blurb:46rem] 2xl:peer-has-[aside_a]/hero:[--blurb:52rem]">
          <div className="mx-auto w-full space-y-5 text-lg leading-relaxed sm:text-xl xl:max-w-(--blurb)">
            {paragraphs.map((p, i) => (
              <p
                key={i}
                className={
                  i === 0
                    ? "first-letter:float-left first-letter:mr-3 first-letter:mt-1.5 first-letter:font-display first-letter:text-[5rem] first-letter:leading-[0.75] first-letter:text-accent"
                    : ""
                }
              >
                {p}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      {/* With no blurb above, the chapters need their own space below the title page. */}
      <div className={`mx-auto flex w-full max-w-6xl flex-col gap-28 px-4 pb-24 sm:px-6 ${paragraphs.length > 0 ? "" : "pt-16"}`}>
        {/* Chapter one: the vibe */}
        {/* Shown even before anyone has voted, so readers can say how it felt. */}
        {moodTags.length > 0 || vibeSide ? (
          <section id="vibe" className="flex scroll-mt-8 flex-col gap-10">
            <ChapterHeading kicker="Chapter one" title="The vibe" />
            {vibe.bestEnjoyed ? (
              <div className="relative overflow-hidden rounded-3xl bg-green px-6 py-10 text-center text-paper sm:px-12">
                <div aria-hidden className="absolute inset-3 rounded-[1.25rem] border border-gilt/40" />
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gilt">Best enjoyed</p>
                <p className="mx-auto mt-3 max-w-2xl text-balance font-display text-3xl italic leading-snug sm:text-5xl">
                  {vibe.bestEnjoyed}.
                </p>
              </div>
            ) : null}
            <div className={`grid gap-5 ${vibeSide ? "md:grid-cols-2" : ""}`}>
              {moodTags.length > 0 ? (
                <div className="rounded-3xl border border-border bg-surface p-7">
                  <h3 className="font-display text-3xl">How it feels</h3>
                  <p className="mt-1 text-sm text-muted">
                    {vibe.moodsFrom === "readers"
                      ? "From readers’ mood votes"
                      : vibe.moodsFrom === "description"
                        ? "A first guess from the book’s description, until readers vote"
                        : "No one has said yet. Be the first."}
                  </p>
                  {vibe.moods.length > 0 ? (
                  <ul className="mt-6 space-y-4">
                    {vibe.moods.map((m) => (
                      <li key={m.slug} className="grid grid-cols-[6.5rem_1fr] items-center gap-4">
                        <Link href={`/search?tags=${m.slug}`} className="font-medium hover:text-accent">
                          {m.name}
                        </Link>
                        <span className="h-3 overflow-hidden rounded-full bg-border/60">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(8, m.strength * 100)}%`,
                              background: genreColor(m.slug).dot,
                            }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                  ) : null}
                  <div className={vibe.moods.length > 0 ? "mt-7 border-t border-border pt-6" : "mt-6"}>
                    <MoodVote workId={book.id} moods={moodTags} />
                  </div>
                </div>
              ) : null}

              {vibeSide ? (
              <div className="flex flex-col gap-5">
                {vibe.pace !== null ? (
                  <div className="rounded-3xl border border-border bg-surface p-7">
                    <h3 className="font-display text-3xl">Pace</h3>
                    <div className="relative mx-4 mt-6 h-2 rounded-full bg-border/70">
                      <span
                        aria-hidden
                        className="absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent text-sm text-paper shadow-md"
                        style={{ left: `${vibe.pace * 50}%` }}
                      >
                        ✦
                      </span>
                    </div>
                    <div className="mt-5 grid grid-cols-3 text-sm text-muted">
                      {["A slow simmer", "Steady", "A page-turner"].map((label, i) => (
                        <span
                          key={label}
                          className={`${i === 1 ? "text-center" : i === 2 ? "text-right" : ""} ${i === vibe.pace ? "font-semibold text-text" : ""}`}
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {vibe.tropes.length > 0 ? (
                  <div className="flex-1 rounded-3xl border border-border bg-surface p-7">
                    <h3 className="font-display text-3xl">You&rsquo;ll find</h3>
                    <div className="mt-5 flex flex-wrap gap-3">
                      {vibe.tropes.map((t, i) => (
                        <Link
                          key={t.slug}
                          href={`/search?tags=${t.slug}`}
                          className={`rounded-full px-4 py-2 font-semibold shadow-[0_3px_0_rgba(31,27,22,0.15)] transition hover:rotate-0 ${
                            [
                              "-rotate-2 bg-oxblood text-paper",
                              "rotate-1 bg-gilt text-ink",
                              "-rotate-1 bg-[#5B3A5E] text-paper",
                              "rotate-2 bg-paper text-ink ring-1 ring-border",
                            ][i % 4]
                          }`}
                        >
                          {t.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Chapter two: marginalia */}
        <section id="marginalia" className="flex scroll-mt-8 flex-col gap-10">
          <ChapterHeading kicker="Chapter two" title="Marginalia" />
          <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-border/40" />}>
            <Marginalia id={book.id} avg={avg} />
          </Suspense>
        </section>

        {/* Chapter three: the catalogue card */}
        <section className="flex flex-col gap-10">
          <ChapterHeading kicker="Chapter three" title="The catalogue card" />
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <CatalogueCard book={book} authorNames={authorNames} main={main} editions={editions} series={series} />
            {authors.map((a) => (
              <figure
                key={a.id}
                className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-surface p-8 text-center"
              >
                <div
                  aria-hidden
                  className="relative grid h-36 w-28 place-items-center overflow-hidden rounded-[50%] border-4 border-double border-gilt bg-green font-display text-5xl text-paper shadow-inner"
                >
                  {a.name.charAt(0)}
                  {/* The portrait sits over the initial, so a photo that fails to load still leaves the monogram. */}
                  {a.photo_url ? (
                    <Image src={a.photo_url} alt="" fill sizes="112px" unoptimized={isAuthorMedia(a.photo_url)} className="object-cover object-top" />
                  ) : null}
                </div>
                <figcaption className="w-full min-w-0 [overflow-wrap:anywhere]">
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted">About the author</p>
                  <p className="mt-2 font-display text-3xl">
                    {a.name}
                    {a.is_verified ? <VerifiedBadge /> : null}
                  </p>
                  {a.birth_date || a.death_date ? (
                    <p className="text-sm text-muted">
                      {a.birth_date?.slice(0, 4) ?? "?"}–{a.death_date?.slice(0, 4) ?? ""}
                    </p>
                  ) : null}
                  {a.bio ? <p className="mt-3 text-left leading-relaxed text-muted">{a.bio}</p> : null}
                  <Link
                    href={authorPath(a)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-accent hover:text-accent"
                  >
                    More from {a.name} <span aria-hidden>→</span>
                  </Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {series ? (
          <Suspense fallback={null}>
            <SeriesInOrder series={series} currentId={book.id} />
          </Suspense>
        ) : null}

        <Suspense fallback={null}>
          <ShelvedNearby id={book.id} />
        </Suspense>
      </div>
    </main>
  );
}

const paceNames = ["A slow simmer", "Steady", "A page-turner"];

/** Right margin: a library-slip "forecast" of how the book feels. */
function ReadingForecast({ vibe }: { vibe: ReturnType<typeof bookVibe> }) {
  if (!vibe.bestEnjoyed && vibe.moods.length === 0) return null;
  return (
    <a
      href="#vibe"
      className="ticket group relative block w-56 rotate-2 rounded-xl min-[1440px]:w-64 bg-green px-6 pb-6 pt-7 text-left text-paper transition duration-300 hover:rotate-0 2xl:w-72"
    >
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-gilt">Reading forecast</p>
      {vibe.bestEnjoyed ? (
        <p className="mt-3 font-display text-2xl italic leading-snug">Best enjoyed {vibe.bestEnjoyed}.</p>
      ) : null}
      {vibe.moods.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {vibe.moods.slice(0, 3).map((m) => (
            <li
              key={m.slug}
              className="inline-flex items-center gap-1.5 rounded-full bg-paper/10 px-2.5 py-1 text-xs font-semibold"
            >
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: genreColor(m.slug).dot }} />
              {m.name}
            </li>
          ))}
        </ul>
      ) : null}
      {vibe.pace !== null ? (
        <p className="mt-4 border-t border-dashed border-paper/25 pt-3 text-sm text-paper/80">
          Pace: <span className="font-semibold text-paper">{paceNames[vibe.pace]}</span>
        </p>
      ) : null}
      <p className="mt-3 text-xs font-semibold text-gilt group-hover:underline">See the full vibe ↓</p>
    </a>
  );
}

/** Trim to a whole word near `max` characters. */
function excerpt(text: string, max = 170) {
  if (text.length <= max) return text;
  return `${text.slice(0, text.lastIndexOf(" ", max)).replace(/[,.;:!?]$/, "")}…`;
}

/** Left margin: the most-liked spoiler-free review, pinned like a note. */
async function MarginNote({ id }: { id: string }) {
  const { reviews } = await getBookCommunity(id);
  const note = reviews.find((r) => r.body && !r.has_spoilers);
  if (!note) return null;
  const name = note.profiles?.display_name || note.profiles?.username || "A reader";
  // Cached for everyone: drop it in the browser if this reader reported it or blocked its writer.
  return (
    <SafetyProvider>
    <Hideable itemId={note.id} userId={note.user_id}>
    <a
      href="#marginalia"
      className="index-card group relative block w-56 -rotate-3 rounded-sm min-[1440px]:w-64 px-6 pb-5 pt-7 text-left shadow-[0_18px_36px_-18px_rgba(31,27,22,0.6)] transition duration-300 hover:rotate-0 2xl:w-72"
    >
      {/* A strip of tape holding the note down */}
      <span
        aria-hidden
        className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-[-4deg] bg-gilt/35 backdrop-blur-[1px]"
      />
      <p className="border-b-2 border-oxblood/45 pb-2 text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-oxblood">
        From the margins
      </p>
      <p className="ruled mt-3 font-display text-xl italic">&ldquo;{excerpt(note.body!)}&rdquo;</p>
      <p className="mt-3 flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">— {name}</span>
        {note.rating ? (
          <span className="text-xs">
            <Stars rating={Number(note.rating)} />
          </span>
        ) : null}
      </p>
      <p className="mt-2 text-xs font-semibold text-accent group-hover:underline">Read all the notes ↓</p>
    </a>
    </Hideable>
    </SafetyProvider>
  );
}

/** Under the title: which series this is and where it falls, linking down to the series in order. */
function SeriesTag({ series }: { series: BookSeries }) {
  return (
    <a
      href="#series"
      className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface/70 px-3.5 py-1.5 text-sm transition hover:border-text/30"
    >
      <span aria-hidden className="text-accent">
        ❧
      </span>
      <span className="truncate">
        {series.position != null ? (
          <>
            <span className="font-semibold">Book {series.position}</span> of {series.name}
          </>
        ) : (
          <>
            Part of <span className="font-semibold">{series.name}</span>
          </>
        )}
      </span>
    </a>
  );
}

/**
 * A quiet way to buy the book, under the shelf button. These are affiliate links, so
 * the note about our commission has to stay beside them (FTC and Bookshop.org rules).
 * The Amazon sentence is theirs, word for word: their agreement doesn't allow rewording it.
 */
function BuyLinks({
  workId,
  title,
  author,
  isbn,
  coming,
  fromAuthors,
}: {
  workId: string;
  title: string;
  author?: string;
  isbn: string | null;
  coming: boolean;
  fromAuthors: ReturnType<typeof linksFromAuthors>;
}) {
  const stores = [
    { name: "Bookshop.org", store: "bookshop.org", href: bookshopUrl({ title, author, isbn }), opens: isbn ? "book" : "search" },
    { name: "Amazon", store: "amazon", href: amazonUrl(title, author), opens: "search" },
  ];
  return (
    <div className="mt-7 text-center">
      {/* The author's own shops. Nothing in it for us, so they sit apart from the note about commission. */}
      {fromAuthors.length ? (
        <div className="mb-5 rounded-2xl border border-border bg-surface px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">From the author</p>
          <ul className="mt-1 flex flex-wrap justify-center gap-x-5">
            {fromAuthors.map((l) => (
              <li key={`${l.author} ${l.url}`}>
                <ShopLink workId={workId} store="author" opens="book" href={l.url} rel="nofollow ugc noopener noreferrer">
                  {l.label}
                </ShopLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p>
        {coming ? "Look for it on" : "Buy it on"}{" "}
        {stores.map((s, i) => (
          <span key={s.store}>
            {i > 0 ? " or " : null}
            <ShopLink workId={workId} store={s.store} opens={s.opens} href={s.href} rel="sponsored noopener">
              {s.name}
            </ShopLink>
          </span>
        ))}
      </p>
      <p className="mt-2 text-balance text-xs leading-relaxed text-muted">
        Bookshop.org supports local bookshops and pays us a commission. As an Amazon Associate I earn from qualifying
        purchases.
      </p>
    </div>
  );
}

function CatalogueCard({
  book,
  authorNames,
  main,
  editions,
  series,
}: {
  book: Book;
  authorNames: string;
  main: Book["editions"][number] | undefined;
  editions: Book["editions"];
  series: BookSeries | null;
}) {
  const rows: [string, string | null | undefined][] = [
    ["Author", catalogueName(authorNames)],
    ["Title", book.title],
    ["Series", series ? seriesEntry(series) : null],
    book.coming ? ["Coming", formatDay(book.release_date!)] : ["First printed", book.first_published_year?.toString()],
    ["Language", book.original_language ? languageNames.of(book.original_language) : null],
    ["Pages", main?.page_count ? String(main.page_count) : null],
    ["ISBN", main?.isbn_13],
  ];
  return (
    <div className="relative overflow-hidden rounded-md border border-[#D8C7A3] bg-[#F6EBD3] p-6 text-ink shadow-[0_18px_40px_-24px_rgba(31,27,22,0.6)] sm:p-8 dark:border-[#5A4C35] dark:bg-[#3A3124] dark:text-paper">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-oxblood/40 pb-3 dark:border-[#EFA58C]/40">
        <p className="text-xs font-bold uppercase tracking-[0.3em]">Booksyde Card Catalogue</p>
        <p className="font-mono text-xs opacity-70">No. {book.id.slice(-4).toUpperCase()}</p>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-center gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
        <dl className="space-y-2.5 font-mono text-sm">
          {rows
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div key={label} className="flex items-baseline gap-2">
                <dt className="shrink-0 text-xs uppercase tracking-widest opacity-70">{label}</dt>
                <span aria-hidden className="mb-1 min-w-4 flex-1 border-b border-dotted border-current opacity-40" />
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ))}
        </dl>
        {/* Ink stamp */}
        <div
          aria-hidden
          className="mx-auto w-fit rotate-[-10deg] rounded-md border-[3px] border-oxblood/70 px-3 py-2 text-center font-mono text-xs font-bold uppercase leading-tight tracking-widest text-oxblood/85 dark:border-[#EFA58C]/70 dark:text-[#EFA58C]/85"
        >
          On the shelves of
          <br />
          {plural(book.shelved_count, "reader")}
        </div>
      </div>

      {editions.length > 0 ? (
        <div className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[0.3em]">Editions</p>
          <ul className="mt-3 divide-y divide-current/15 border-y border-current/15 font-mono text-xs">
            {editions.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                <span>
                  {formatLabels[e.format]}
                  {e.publisher ? ` · ${e.publisher}` : ""}
                  {e.published_date ? ` · ${e.published_date.slice(0, 4)}` : ""}
                </span>
                <span className="opacity-70">
                  {[e.page_count ? `${e.page_count} pp` : null, e.isbn_13].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Streamed pieces

async function TitlePageStats({ id, avg }: { id: string; avg: number }) {
  const { distribution, shelves } = await getBookCommunity(id);
  const verdict = ratingVerdict(distribution);
  return (
    <div className="mt-6 flex flex-col items-center gap-2 sm:items-start">
      <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
        <span className="text-xl">
          <Stars rating={Math.round(avg * 2) / 2} />
        </span>
        <span className="font-display text-2xl leading-none">{formatRating(avg)}</span>
        {verdict.total > 0 ? (
          <span className="text-sm text-muted">
            ·{" "}
            {verdict.showShare
              ? `loved by ${Math.round(verdict.lovedShare * 100)}% of ${plural(verdict.total, "reader")}`
              : plural(verdict.total, "rating")}
          </span>
        ) : null}
      </p>
      {shelves.reading + shelves.wantToRead > 0 ? (
        <p className="text-sm text-muted">
          {shelves.reading > 0 ? <>📖 {shelves.reading} reading it now</> : null}
          {shelves.reading > 0 && shelves.wantToRead > 0 ? <span className="mx-2">·</span> : null}
          {shelves.wantToRead > 0 ? <>🔖 {shelves.wantToRead} saving it for later</> : null}
        </p>
      ) : null}
    </div>
  );
}

const segmentShades = ["#B8893A", "#CFA75E", "#C9B79A", "#B9A58C", "#A08E7A"];

async function Marginalia({ id, avg }: { id: string; avg: number }) {
  const { distribution, reviews } = await getBookCommunity(id);
  const verdict = ratingVerdict(distribution);
  return (
    <div className="flex flex-col gap-12">
      {/* The verdict, in a sentence and a single bar */}
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 text-center">
        <p className="font-display text-4xl italic sm:text-5xl">{verdict.headline}.</p>
        {verdict.total > 0 ? (
          <>
            <p className="text-muted">
              {verdict.showShare
                ? `${Math.round(verdict.lovedShare * 100)}% of ${plural(verdict.total, "reader")} gave it four stars or more`
                : `${plural(verdict.total, "rating")} so far`}{" "}
              · average {formatRating(avg)}
            </p>
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-border/60"
              role="img"
              aria-label={verdict.segments.map((s) => `${s.ratings} gave ${s.stars} stars`).join(", ")}
            >
              {verdict.segments.map((s, i) =>
                s.ratings > 0 ? (
                  <span
                    key={s.stars}
                    style={{
                      width: `${(s.ratings / verdict.total) * 100}%`,
                      background: segmentShades[i],
                    }}
                  />
                ) : null,
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
              {verdict.segments.map((s, i) => (
                <span key={s.stars} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: segmentShades[i] }} />
                  {s.stars}★ {s.ratings}
                </span>
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* Reviews as ruled index cards */}
      {reviews.length === 0 ? (
        <p className="text-center text-muted">No notes in the margins yet. Be the first to leave one.</p>
      ) : (
        // Cached for everyone: SafetyProvider hides, in the browser, what this reader reported or whoever they blocked.
        <SafetyProvider>
        <ul className="grid gap-8 md:grid-cols-2">
          {reviews.map((r, i) => {
            const name = r.profiles?.display_name || r.profiles?.username || "A reader";
            return (
              <Hideable key={r.id} itemId={r.id} userId={r.user_id}>
              <li
                className={`index-card relative rounded-sm px-6 pb-7 pt-5 shadow-[0_14px_30px_-18px_rgba(31,27,22,0.55)] transition duration-300 hover:rotate-0 ${
                  i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"
                }`}
              >
                <div className="flex items-center gap-3 border-b-2 border-oxblood/45 pb-3">
                  <Avatar name={name} src={r.profiles?.avatar_url} ink={r.profiles?.theme_color} className="size-9 rounded-full text-lg" />
                  <span className="min-w-0 flex-1">
                    {r.profiles?.username ? (
                      <Link href={`/u/${r.profiles.username}`} className="block truncate font-display text-xl leading-tight hover:text-accent">
                        {name}
                      </Link>
                    ) : (
                      <span className="block truncate font-display text-xl leading-tight">{name}</span>
                    )}
                    <span className="block text-xs text-muted">
                      {r.profiles?.username ? `@${r.profiles.username} · ` : ""}
                      {dateFormat.format(new Date(r.created_at))}
                    </span>
                  </span>
                  {r.rating ? (
                    <span className="shrink-0 text-sm">
                      <Stars rating={Number(r.rating)} />
                    </span>
                  ) : null}
                  {r.profiles?.username ? (
                    <SafetyMenu target={{ type: "review", id: r.id }} author={{ id: r.user_id, username: r.profiles.username }} className="shrink-0" />
                  ) : null}
                </div>
                <div className="ruled mt-3">
                  <ReviewBody body={r.body ?? ""} hasSpoilers={r.has_spoilers} />
                </div>
              </li>
              </Hideable>
            );
          })}
        </ul>
        </SafetyProvider>
      )}
    </div>
  );
}

/**
 * The books of the series we hold, in reading order, with this one marked.
 * With nothing else of the series on file it just says where this one falls.
 */
async function SeriesInOrder({ series, currentId }: { series: BookSeries; currentId: string }) {
  const books = await getSeriesBooks(series.id);
  const others = books.filter((b) => b.id !== currentId);
  const numbered = books.filter((b) => b.position != null);
  // Book 1 isn't on file yet: say so, rather than let the shelf suggest it starts here.
  const startsLater = series.position != null && series.position > 1 && !numbered.some((b) => b.position! <= 1);

  return (
    <section id="series" className="flex scroll-mt-8 flex-col gap-10">
      <ChapterHeading kicker="Read in order" title={series.name} />
      {others.length === 0 ? (
        <p className="mx-auto max-w-xl text-center text-lg text-muted">
          {seriesLabel(series)}. The rest of the series isn&rsquo;t on Booksyde yet —{" "}
          <Link href={`/search?q=${encodeURIComponent(series.name)}`} className="text-text underline decoration-border underline-offset-4 hover:decoration-accent">
            look for it in the wider stacks
          </Link>
          .
        </p>
      ) : (
        <div>
          <ol className="mx-auto flex w-fit max-w-full snap-x gap-5 overflow-x-auto px-3 pb-1 pt-3 [scrollbar-width:thin] sm:gap-7">
            {books.map((b) => {
              const here = b.id === currentId;
              const author = [...b.work_contributors]
                .filter((c) => c.role === "author")
                .sort((x, y) => x.position - y.position)[0]?.authors?.name ?? "";
              const card = (
                <>
                  <span className={`block rounded-[4px] ${here ? "outline-2 outline-offset-4 outline-accent" : ""}`}>
                    <BookCover title={b.title} author={author} src={b.cover_url} color={b.cover_color} sizes="144px" />
                  </span>
                  <span className={`mt-4 block text-xs font-semibold uppercase tracking-[0.2em] ${here ? "text-accent" : "text-muted"}`}>
                    {b.position != null ? `Book ${b.position}` : "In the series"}
                    {here ? <span className="sr-only"> (this book)</span> : null}
                  </span>
                  <span className="mt-1 block font-display text-lg leading-tight">{b.title}</span>
                </>
              );
              return (
                <li key={b.id} className="w-28 shrink-0 snap-start text-center sm:w-36" aria-current={here ? "true" : undefined}>
                  <ShelfBook
                    workId={b.id}
                    title={b.title}
                    here={here}
                    linkClassName={here ? "block cursor-pointer" : "group block transition duration-300 hover:-translate-y-1.5 hover:text-accent"}
                  >
                    {card}
                  </ShelfBook>
                </li>
              );
            })}
          </ol>
          {startsLater ? (
            <p className="mt-6 text-center text-sm text-muted">
              Book 1 isn&rsquo;t on Booksyde yet —{" "}
              <Link href={`/search?q=${encodeURIComponent(series.name)}`} className="text-text underline decoration-border underline-offset-4 hover:decoration-accent">
                find it in the wider stacks
              </Link>
              .
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

async function ShelvedNearby({ id }: { id: string }) {
  const similar = await getSimilarBooks(id);
  if (similar.length === 0) return null;
  return (
    <section className="flex flex-col gap-10">
      <ChapterHeading kicker="Epilogue" title="Shelved nearby" />
      <Bookshelf books={similar} />
    </section>
  );
}

function BookSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-10 px-4 py-12 sm:flex-row sm:items-center sm:gap-12 sm:py-16 lg:py-20">
      <div className="aspect-[2/3] w-52 shrink-0 animate-pulse rounded bg-border/60 sm:w-56 md:w-64 lg:w-80 2xl:w-96" />
      <div className="flex w-full flex-col items-center gap-4 sm:items-start">
        <div className="h-3 w-40 animate-pulse rounded bg-border/60" />
        <div className="h-16 w-3/4 animate-pulse rounded bg-border/60" />
        <div className="h-6 w-56 animate-pulse rounded bg-border/60" />
      </div>
    </main>
  );
}
