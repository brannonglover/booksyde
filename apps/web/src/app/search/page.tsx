import { authorPath, isAuthorMedia,
  type BookLike,
  type BrowseDrawer,
  bookSeries,
  canAskLibrarian,
  type CatalogBook,
  compactCount,
  formatRating,
  heldAlready,
  lifeYears,
  describesBook,
  LIBRARIAN_STACKS_WAIT_MS,
  maybeForLibrarian,
  namedInStacks,
  namesExactly,
  seriesLabel,
  tagBlurbs,
  wishFor,
  wishTitle,
} from "@booksyde/shared";
import { genreColor, mixHex, palette } from "@booksyde/theme";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { TrackSearch } from "@/components/analytics";
import { Avatar } from "@/components/avatar";
import { BookCover } from "@/components/book-cover";
import { isOurCover } from "@/lib/our-covers";
import { SeriesLine } from "@/components/series-line";
import { ShelfBook } from "@/components/shelf-book";
import { VerifiedBadge } from "@/components/verified-badge";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { DEFAULT_INK, inkBorder, inkVars } from "@/lib/inks";
import { getBrowseDrawers, getDrawers, getWishShelf, parseSearch, searchEverything, searchWiderStacks, type WiderStacksBook } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { Librarian, MoreWays } from "./more-ways";
import { RequestSlip } from "./request-slip";
import { SearchBox } from "./search-box";

type Params = Record<string, string | string[] | undefined>;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const { q } = parseSearch(await searchParams);
  return { title: q ? `“${q}” in the catalogue` : "The card catalogue" };
}

export default function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader showSearch={false} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 sm:px-6">
        <section className="mx-auto max-w-3xl pt-12 text-center sm:pt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">The card catalogue</p>
          <h1 className="mt-3 font-display text-5xl leading-none tracking-tight sm:text-7xl">
            What are you <em className="text-accent">looking for</em>?
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
            Ask for a title, an author, an ISBN off the back cover, or whatever you remember of the plot. We forgive typos.
          </p>
          <div className="mt-8 text-left">
            <Suspense fallback={<SearchBoxFallback />}>
              <SearchBox autoFocus />
            </Suspense>
          </div>
        </section>

        <Suspense fallback={<ResultsSkeleton />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

function SearchBoxFallback() {
  return (
    <div className="rounded-[14px] bg-gradient-to-b from-[#D9B46A] via-[#B8893A] to-[#8E6827] p-[3px]">
      <div className="h-[3.75rem] rounded-[11px] bg-[#FFFDF6] dark:bg-[#F3EADB] sm:h-16" />
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="mt-16 grid gap-5 md:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-48 animate-pulse rounded-2xl bg-border/40" />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Results */

function hrefFor(q: string, tags: string[]) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (tags.length) p.set("tags", tags.join(","));
  const qs = p.toString();
  return qs ? `/search?${qs}` : "/search";
}

async function Results({ searchParams }: { searchParams: Promise<Params> }) {
  const { q, tags } = parseSearch(await searchParams);
  if (!q && tags.length === 0) return <Browse drawers={await getBrowseDrawers()} />;

  const drawers = await getDrawers();

  const [{ books, authors, readers }, signedIn, asked] = await Promise.all([
    searchEverything(q, tags),
    isSignedIn(),
    // With a mood or genre picked, the book named may be one of ours in another drawer.
    tags.length && maybeForLibrarian(q) ? searchWithoutTags(q) : null,
  ]);
  // Nothing filed under the mood or genre picked: look past it, so a filter left on doesn't hide a book.
  const pastFilter = Boolean(q) && tags.length > 0 && books.length === 0;
  const everywhere = asked ?? (pastFilter ? await searchWithoutTags(q) : []);
  const body = { q, tags, drawers, books, authors, readers, signedIn };
  const shown = pastFilter ? { ...body, books: everywhere, pastFilter } : body;
  // Maybe the plot of a book, or the kind wanted: the wider stacks have a moment to know it by name, and if they don't the librarian goes first.
  const named = [
    ...[...books, ...everywhere].map((b) => ({ title: b.title, subtitle: b.subtitle, authors: authorNames(b), series: bookSeries(b)?.name })),
    ...authors.map((a) => ({ title: "", authors: [a.name] })),
  ];
  const maybeDescribing = describesBook(q, named);

  return (
    <div className="mt-16">
      <TrackSearch query={q} tags={tags} books={maybeDescribing ? books.length : shown.books.length} authors={authors.length} readers={readers.length} signedIn={signedIn} />
      {maybeDescribing ? (
        <Suspense fallback={<ListeningSkeleton />}>
          <DescribedResults filtered={body} shown={shown} />
        </Suspense>
      ) : (
        <ResultsBody {...shown} describing={false} />
      )}
    </div>
  );
}

type Body = {
  q: string;
  tags: string[];
  drawers: Drawer[];
  signedIn: boolean;
  /** Nothing was filed under the moods or genres picked, so `books` are from a search without them. */
  pastFilter?: boolean;
} & Pick<Awaited<ReturnType<typeof searchEverything>>, "books" | "authors" | "readers">;

/** Our books for a search whatever they're filed under; none if that fails, since it's an extra. */
function searchWithoutTags(q: string) {
  return searchEverything(q, []).then((r) => r.books).catch(() => []);
}

/** The wider stacks' answer, or null if it's slow: a description shouldn't wait long for it. */
function promptStacks(q: string) {
  return Promise.race([searchWiderStacks(q), new Promise<null>((done) => setTimeout(done, LIBRARIAN_STACKS_WAIT_MS, null))]);
}

/** The librarian is told of the filter, so a description keeps to it; a book named is looked for past it. */
async function DescribedResults({ filtered, shown }: { filtered: Body; shown: Body }) {
  const found = await promptStacks(filtered.q);
  const describing = describesBook(
    filtered.q,
    (found ?? []).map((b) => ({ title: b.title, subtitle: b.subtitle, authors: b.authors.map((a) => a.name) })),
  );
  return <ResultsBody {...(describing ? filtered : shown)} describing={describing} />;
}

/** While we find out whether a search names a book or describes one. */
function ListeningSkeleton() {
  return (
    <p role="status" className="flex items-center gap-3 text-muted">
      <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-border border-t-accent" />
      Looking for your book…
    </p>
  );
}

/**
 * What a search found. `describing`: it's the plot of a book, or the kind
 * wanted, so our librarian answers above everything else. When it's the kind
 * wanted, a shelf of ours that fits goes with her: above her for a visitor
 * who'd have to sign in to ask, below her otherwise.
 */
function ResultsBody({ q, tags, drawers, books, authors, readers, signedIn, pastFilter = false, describing }: Body & { describing: boolean }) {
  const tagName = (slug: string) => drawers.find((d) => d.slug === slug)?.name ?? slug;
  const filedUnder = [q ? `“${q}”` : null, ...tags.map(tagName)].filter(Boolean).join(" + ");
  const filed = pastFilter ? 0 : books.length;
  const nothing = books.length === 0 && authors.length === 0 && readers.length === 0;
  const people = authors.length > 0 || readers.length > 0;
  // Readers and authors go above the chips when they're what the search found: no
  // books, or a handle typed with its @. Otherwise they sit beside the books.
  const peopleFirst = people && (books.length === 0 || q.startsWith("@"));
  // The book named goes first wherever it is: ours, then the wider stacks', then our looser matches.
  const onFile = books.map((b) => ({ title: b.title, subtitle: b.subtitle, authors: authorNames(b) }));
  const stacksWanted = Boolean(q) && (tags.length === 0 || pastFilter);
  const named = stacksWanted ? books.filter((_, i) => namesExactly(q, onFile[i])) : [];
  const others = books.filter((b) => !named.includes(b));
  const cards = `grid grid-cols-1 gap-4 md:grid-cols-2 ${people && !peopleFirst ? "" : "xl:grid-cols-3"}`;
  const alsoFound = [
    readers.length ? `${readers.length} ${readers.length === 1 ? "reader" : "readers"}` : null,
    authors.length ? `${authors.length} ${authors.length === 1 ? "author" : "authors"}` : null,
  ].filter(Boolean);

  const wish = describing ? wishFor(q, tags) : null;
  const shelf = wish?.tags.length ? (
    <Suspense fallback={null}>
      <WishShelf tags={wish.tags} tagName={tagName} first={!signedIn} />
    </Suspense>
  ) : null;
  const librarian = canAskLibrarian(q) ? (
    <Librarian key={`${q}|${tags.join(",")}`} q={q} tags={tags} signedIn={signedIn} automatic={describing} />
  ) : null;

  return (
    <>
      {describing ? (
        <div className="flex flex-col gap-16">
          {signedIn ? null : shelf}
          {librarian}
          {signedIn ? shelf : null}
        </div>
      ) : null}
      {/* Summary + the narrowing chips. Under the librarian, "No books" and chips with nothing to narrow only get in the way. */}
      {describing && nothing ? (
        tags.length ? (
          <div className="mt-16 border-t border-border pt-6">
            <Narrow q={q} tags={tags} drawers={drawers} />
            <Link href={hrefFor(q, [])} className="mt-4 inline-block text-sm font-semibold text-accent underline underline-offset-4">
              Search for this without the filter
            </Link>
          </div>
        ) : null
      ) : (
        <div className={`flex flex-col gap-5 border-b border-border pb-6 ${describing ? "mt-20" : ""}`}>
          <p className="text-muted">
            <span className="font-display text-3xl text-text">{filed === 0 ? "No" : filed}</span>{" "}
            {filed === 1 ? "book" : "books"}
            {alsoFound.length ? `, ${alsoFound.join(", ")}` : null} for <span className="font-semibold text-text">{filedUnder}</span>
          </p>
          {peopleFirst ? (
            <div className="grid grid-cols-1 gap-10 py-2 md:grid-cols-2">
              {readers.length ? <ReaderList readers={readers} /> : null}
              {authors.length ? <AuthorList authors={authors} /> : null}
            </div>
          ) : null}
          {describing && books.length === 0 ? null : <Narrow q={q} tags={tags} drawers={drawers} />}
          {pastFilter ? (
            <p className="text-muted">
              Nothing filed under {tags.map(tagName).join(" + ")}, so we looked everywhere.{" "}
              <Link href={hrefFor(q, [])} scroll={false} className="font-semibold text-accent underline underline-offset-4">
                Clear the filter
              </Link>
            </p>
          ) : null}
        </div>
      )}

      {nothing ? (
        // A plain text search goes straight to the wider stacks below; they show the empty card if they come up dry too.
        stacksWanted || describing ? null : <NoCards q={q} tags={tags} />
      ) : books.length ? (
        <div className={`mt-10 grid grid-cols-1 gap-12 ${people && !peopleFirst ? "lg:grid-cols-[1fr_18rem]" : ""}`}>
          <section aria-label="Books" className="flex flex-col gap-4">
            {named.length ? <CardList books={named} className={cards} /> : null}
            {stacksWanted ? (
              <Suspense fallback={null}>
                <NamedInStacks q={q} onFile={onFile} className={cards} />
              </Suspense>
            ) : null}
            {others.length ? <CardList books={others} className={cards} /> : null}
          </section>
          {people && !peopleFirst ? (
            <aside className="flex flex-col gap-10">
              {authors.length ? <AuthorList authors={authors} /> : null}
              {readers.length ? <ReaderList readers={readers} /> : null}
            </aside>
          ) : null}
        </div>
      ) : null}

      {stacksWanted ? (
        <Suspense fallback={<StacksSkeleton />}>
          <WiderStacks
            q={q}
            onFile={onFile}
            headline={books.length === 0}
            describing={describing}
          />
        </Suspense>
      ) : null}

      {/* A button to ask her, unless the search was a description and she's answering it at the top already. */}
      {describing ? null : librarian}

      {stacksWanted ? <MoreWays q={q} signedIn={signedIn} headline={books.length === 0} /> : null}
    </>
  );
}

function CardList({ books, className }: { books: CatalogBook[]; className: string }) {
  return (
    <ol className={className}>
      {books.map((book) => (
        <li key={book.id}>
          <CatalogueCard book={book} />
        </li>
      ))}
    </ol>
  );
}

/** Our own books for a reader who says how they'd like one to feel, found by mood and genre: no AI, no sign-in. */
async function WishShelf({ tags, tagName, first }: { tags: string[]; tagName: (slug: string) => string; first: boolean }) {
  const { tags: drawers, books } = await getWishShelf(tags);
  if (!books.length) return null;
  return (
    <section aria-labelledby="wish-shelf" className={first ? "" : "border-t border-border pt-12"}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">From our shelves</p>
          <h2 id="wish-shelf" className="mt-2 font-display text-4xl leading-none sm:text-5xl">
            {wishTitle(drawers)}
          </h2>
          <p className="mt-3 text-muted">Filed under {drawers.map(tagName).join(" + ")}</p>
        </div>
        <Link href={hrefFor("", drawers)} className="text-sm font-semibold text-accent underline underline-offset-4">
          See more like these
        </Link>
      </div>
      <CardList books={books} className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" />
    </section>
  );
}

/** The book the search names, when it's in the wider stacks and not on our shelves: above our looser matches. */
async function NamedInStacks({ q, onFile, className }: { q: string; onFile: BookLike[]; className: string }) {
  const books = namedInStacks(q, (await searchWiderStacks(q)) ?? [], onFile);
  if (!books.length) return null;
  return (
    <div className="mb-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-muted">Not on Booksyde yet: add it</p>
      <ol className={className}>
        {books.map((book) => (
          <li key={book.olid}>
            <RequestSlip book={book} />
          </li>
        ))}
      </ol>
    </div>
  );
}

async function isSignedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

function authorNames(book: CatalogBook) {
  return [...book.work_contributors]
    .filter((c) => c.role === "author")
    .sort((a, b) => a.position - b.position)
    .map((c) => c.authors.name);
}

function StacksSkeleton() {
  return (
    <div className="mt-10 grid gap-5 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 animate-pulse rounded-2xl bg-border/40" />
      ))}
    </div>
  );
}

/** Beyond our own shelves: Open Library's (and Google Books') matches. */
async function WiderStacks({ q, onFile, headline, describing }: { q: string; onFile: BookLike[]; headline: boolean; describing: boolean }) {
  const found = await searchWiderStacks(q);
  const named = namedInStacks(q, found ?? [], onFile);
  const rest = (found ?? []).filter((b) => !named.includes(b) && !heldAlready(b, onFile));
  // With books of ours above, the ones named are up there already (see NamedInStacks).
  const books = (onFile.length ? rest : [...named, ...rest]).slice(0, 6);
  if (found && books.length === 0) return headline && !describing ? <NoCards q={q} tags={[]} stacksChecked /> : null;
  return <StacksShelf q={q} found={found} books={books} headline={headline && !describing} />;
}

/** Open Library results we don't hold yet, as request slips that add them to the catalogue. */
function StacksShelf({ q, found, books, headline }: { q: string; found: WiderStacksBook[] | null; books: WiderStacksBook[]; headline: boolean }) {
  return (
    <section aria-labelledby="wider-stacks" className={headline ? "mt-10" : "mt-20 border-t border-border pt-12"}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Not on Booksyde yet</p>
          <h2 id="wider-stacks" className="mt-2 font-display text-4xl leading-none sm:text-5xl">
            From the <em className="text-accent">wider stacks</em>
          </h2>
          <p className="mt-3 max-w-xl text-muted">
            {headline ? "We don’t have it on our shelves yet, but these are out there. " : ""}
            Add one and it joins the catalogue, ready to shelve and review.
          </p>
        </div>
        <a
          href={`https://openlibrary.org/search?q=${encodeURIComponent(q)}`}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-muted underline decoration-border underline-offset-4 hover:text-text"
        >
          Courtesy of Open Library{books.some((b) => b.googleId) ? " and Google Books" : ""} ↗
        </a>
      </div>
      {found === null ? (
        <p className="mt-8 rounded-sm border border-dashed border-border p-6 text-center text-muted">
          The wider stacks aren’t answering right now. Try again in a moment.
        </p>
      ) : (
        <ol className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {books.map((book) => (
            <li key={book.olid}>
              <RequestSlip book={book} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

type Drawer = Awaited<ReturnType<typeof getDrawers>>[number];

/** Mood and genre chips: one at a time. Tapping a chip swaps it in; tapping the chosen one clears it. */
function Narrow({ q, tags, drawers }: { q: string; tags: string[]; drawers: Drawer[] }) {
  const options = drawers.filter((d) => (d.kind === "mood" || d.kind === "genre") && (d.works > 0 || tags.includes(d.slug)));
  return (
    <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      <span className="mr-1 shrink-0 text-xs font-semibold uppercase tracking-[0.18em] text-muted">Narrow by</span>
      {options.map((d) => {
        const on = tags.includes(d.slug);
        const ink = genreColor(d.slug);
        const next = on ? tags.filter((t) => t !== d.slug) : [d.slug];
        return (
          <Link
            key={d.slug}
            href={hrefFor(q, next)}
            scroll={false}
            aria-pressed={on}
            {...track(AnalyticsEvent.MoodChipClicked, {
              tag: d.slug,
              label: d.name,
              kind: d.kind,
              location: "search_narrow",
              action: on ? "remove" : "add",
            })}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-sm transition ${
              on ? "border-transparent font-semibold" : "border-border text-muted hover:border-text/30 hover:text-text"
            }`}
            style={on ? { background: ink.bg, color: ink.fg } : undefined}
          >
            <span aria-hidden className="size-2 rounded-full" style={{ background: ink.dot }} />
            {d.name}
            {on ? <span aria-hidden>✕</span> : null}
          </Link>
        );
      })}
    </div>
  );
}

function NoCards({ q, tags, stacksChecked = false }: { q: string; tags: string[]; stacksChecked?: boolean }) {
  return (
    <div className="relative isolate mx-auto mt-14 max-w-lg overflow-hidden rounded-2xl border border-dashed border-border px-8 py-10 text-center">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 size-64 -translate-x-1/2 rounded-full bg-accent opacity-15 blur-3xl"
      />
      {/* Three blank covers, fanned like books someone just pulled off a shelf */}
      <div aria-hidden className="mx-auto flex h-20 w-28 items-end justify-center">
        <span className="h-16 w-11 translate-x-3 -rotate-12 rounded-[3px] bg-oxblood/70 shadow-md" />
        <span className="z-10 grid h-20 w-14 place-items-center rounded-[3px] bg-green font-display text-2xl text-gilt shadow-[0_14px_24px_-12px_rgba(0,0,0,0.6)]">?</span>
        <span className="h-16 w-11 -translate-x-3 rotate-12 rounded-[3px] bg-gilt/80 shadow-md" />
      </div>
      <p className="mt-6 font-display text-3xl leading-tight">Nothing turned up</p>
      <p className="mx-auto mt-2 max-w-sm text-muted">
        {q ? <>We couldn&rsquo;t find &ldquo;{q}&rdquo; {stacksChecked ? "here, on Open Library or on Google Books" : "on Booksyde"}. </> : null}
        {tags.length
          ? "Try another mood or genre, or clear the filter."
          : stacksChecked
            ? "Try a shorter word or an author’s surname, or describe what you remember of the book."
            : "Try a shorter word, an author’s surname, or the ISBN on the back."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm font-semibold">
        {tags.length && q ? (
          <Link href={hrefFor(q, [])} className="rounded-full bg-primary px-4 py-2 text-primary-text hover:opacity-90">
            Search &ldquo;{q}&rdquo; without the filter
          </Link>
        ) : null}
        <Link href="/search" className="rounded-full border border-border px-4 py-2 hover:bg-surface">
          Browse by mood &amp; genre
        </Link>
      </div>
    </div>
  );
}

/** One book as a cover-forward result card, washed in the colour of its cover. */
function CatalogueCard({ book }: { book: CatalogBook }) {
  const authors = [...book.work_contributors]
    .filter((c) => c.role === "author")
    .sort((a, b) => a.position - b.position)
    .map((c) => c.authors);
  const byline = authors.map((a) => a.name).join(" & ") || "Unknown";
  const subjects = [...book.work_tags]
    .filter((t) => t.votes > 0 && (t.tags.kind === "genre" || t.tags.kind === "mood"))
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 3)
    .map((t) => t.tags);
  const tint = book.cover_color ?? (subjects[0] ? genreColor(subjects[0].slug).dot : null) ?? palette.gilt;
  const series = bookSeries(book);

  return (
    <ShelfBook
      workId={book.id}
      title={book.title}
      className="h-full"
      linkClassName="group relative isolate flex h-full gap-5 overflow-hidden rounded-2xl border border-border bg-surface p-4 transition duration-300 hover:-translate-y-1 hover:border-text/20 hover:shadow-[0_24px_48px_-28px_rgba(0,0,0,0.55)] sm:p-5"
    >
      {/* A soft wash of the cover's own colour, brighter on hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-20 -z-10 size-64 rounded-full opacity-30 blur-3xl transition-opacity duration-500 group-hover:opacity-50"
        style={{ background: tint }}
      />
      <BookCover
        title={book.title}
        author={byline}
        src={book.cover_url}
        color={book.cover_color}
        sizes="112px"
        className="w-24 shrink-0 self-start transition duration-300 group-hover:-rotate-2 group-hover:scale-[1.04] sm:w-28"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {book.coming || book.first_published_year ? (
          <p className="text-xs font-medium tabular-nums text-muted">{book.coming ?? book.first_published_year}</p>
        ) : null}
        <h3 className="mt-0.5 line-clamp-2 font-display text-[1.65rem] leading-[1.05] tracking-tight transition-colors group-hover:text-accent">
          {book.title}
        </h3>
        {book.subtitle ? <p className="mt-1 line-clamp-1 text-sm text-muted">{book.subtitle}</p> : null}
        <p className="mt-1.5 truncate text-sm">
          <span className="text-muted">by </span>
          <span className="font-medium">{byline}</span>
        </p>
        {series ? <SeriesLine label={seriesLabel(series)} /> : null}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
          {book.ratings_count > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-highlight/15 px-2.5 py-1 text-xs font-semibold"
              aria-label={`Rated ${formatRating(Number(book.avg_rating))} from ${book.ratings_count} ${book.ratings_count === 1 ? "rating" : "ratings"}`}
            >
              <span aria-hidden className="text-highlight">★</span>
              {formatRating(Number(book.avg_rating))}
              <span className="font-normal text-muted">({compactCount(book.ratings_count)})</span>
            </span>
          ) : null}
          {subjects.map((t) => (
            <span
              key={t.slug}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted"
            >
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: genreColor(t.slug).dot }} />
              {t.name}
            </span>
          ))}
        </div>
      </div>
    </ShelfBook>
  );
}

type Author = Awaited<ReturnType<typeof searchEverything>>["authors"][number];
type Reader = Awaited<ReturnType<typeof searchEverything>>["readers"][number];

function AsideHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-muted">
      {children}
      <span aria-hidden className="h-px flex-1 bg-border" />
    </h2>
  );
}

function AuthorList({ authors }: { authors: Author[] }) {
  return (
    <section>
      <AsideHeading>Authors</AsideHeading>
      <ul className="flex flex-col gap-3">
        {authors.map((a) => {
          const n = a.works;
          return (
            <li key={a.id}>
              <Link href={authorPath(a)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface">
                <span
                  aria-hidden
                  className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-gilt/60 bg-surface font-display text-xl"
                >
                  {a.name
                    .split(/\s+/)
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")}
                  {a.photo_url ? (
                    <Image src={a.photo_url} alt="" fill sizes="48px" unoptimized={isAuthorMedia(a.photo_url)} className="object-cover object-top" />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-xl leading-tight">
                    {a.name}
                    {a.is_verified ? <VerifiedBadge /> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {[lifeYears(a.birth_date, a.death_date), `${n} ${n === 1 ? "book" : "books"} on file`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReaderList({ readers }: { readers: Reader[] }) {
  return (
    <section>
      <AsideHeading>Readers</AsideHeading>
      <ul className="flex flex-col gap-3">
        {readers.map((r) => {
          const ink = r.theme_color ?? DEFAULT_INK;
          const name = r.display_name || r.username;
          return (
            <li key={r.id}>
              <Link
                href={`/u/${r.username}`}
                className={`flex items-center gap-3 rounded-sm border-[3px] border-double bg-[#FBF5E8] p-3 text-ink hover:-translate-y-0.5 transition dark:bg-[#5E4C3B] dark:text-paper ${inkBorder}`}
                style={inkVars(ink)}
              >
                <Avatar name={name} src={r.avatar_url} ink={ink} className="size-10 rounded-full border-2 border-gilt text-xl" />
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg leading-tight">{name}</span>
                  <span className="block truncate text-xs text-muted">
                    @{r.username}
                    {r.is_private ? " · 🔒" : ""} · {compactCount(r.followers_count)}{" "}
                    {r.followers_count === 1 ? "follower" : "followers"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ----------------------------------------------------------------- Browse */

const suggestions = [
  { label: "Jane Austen", href: hrefFor("Jane Austen", []) },
  { label: "frankenstien", note: "typo and all", href: hrefFor("frankenstien", []) },
  { label: "978-0-14-143951-8", note: "an ISBN", href: hrefFor("978-0-14-143951-8", []) },
  { label: "gothic", href: hrefFor("gothic", []) },
];

/** No query yet: a few things to try, and the moods and genres to browse. */
function Browse({ drawers }: { drawers: BrowseDrawer[] }) {
  const moods = drawers.filter((d) => d.kind === "mood");
  const genres = drawers.filter((d) => d.kind === "genre");
  return (
    <div className="mt-14">
      <p className="text-center text-sm text-muted">
        <span className="mr-1">Try asking for</span>
        {suggestions.map((s, i) => (
          <span key={s.label}>
            <Link href={s.href} className="font-mono text-text underline decoration-border underline-offset-4 hover:decoration-accent">
              {s.label}
            </Link>
            {s.note ? <span className="italic"> ({s.note})</span> : null}
            {i < suggestions.length - 2 ? ", " : i === suggestions.length - 2 ? " or " : ""}
          </span>
        ))}
      </p>

      <div className="mt-16 space-y-14">
        <Collection title="Browse by mood" blurb="Start with how you want a book to feel." drawers={moods} />
        <Collection title="Browse by genre" blurb="Or pick a genre you already love." drawers={genres} />
      </div>
    </div>
  );
}

function Collection({ title, blurb, drawers }: { title: string; blurb: string; drawers: BrowseDrawer[] }) {
  if (drawers.length === 0) return null;
  return (
    <section>
      <h2 className="font-display text-3xl leading-none sm:text-4xl">{title}</h2>
      <p className="mt-2 text-muted">{blurb}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {drawers.map((d) => (
          <li key={d.slug}>
            <BrowseCard drawer={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A mood or genre as a card: a small fan of its best-loved covers, a line on what it's like, and an arrow. */
function BrowseCard({ drawer }: { drawer: BrowseDrawer }) {
  const tint = genreColor(drawer.slug).dot;
  const empty = drawer.works === 0;
  const face = (
    <>
      <CoverFan covers={drawer.covers} tint={tint} />
      <span className="min-w-0 flex-1">
        <span className="block leading-tight">
          <span className="font-semibold text-text">{drawer.name}</span>
          {empty ? null : <span className="ml-1.5 text-xs text-muted">{compactCount(drawer.works)}</span>}
        </span>
        <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">
          {empty ? "Nothing tagged yet" : (tagBlurbs[drawer.slug] ?? `${drawer.works} books`)}
        </span>
      </span>
      {empty ? null : (
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--tag)_16%,transparent)] text-[color-mix(in_srgb,var(--tag)_60%,var(--color-text))] transition-colors group-hover:bg-[var(--tag)] group-hover:text-white"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 10h11m-4-4 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </>
  );
  const shell = "group flex h-full items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-3";
  const style = { "--tag": tint } as React.CSSProperties;
  if (empty) return <div className={`${shell} opacity-60`} style={style}>{face}</div>;
  return (
    <Link
      href={hrefFor("", [drawer.slug])}
      aria-label={`${drawer.name}, ${drawer.works} ${drawer.works === 1 ? "book" : "books"}`}
      style={style}
      {...track(AnalyticsEvent.MoodChipClicked, { tag: drawer.slug, label: drawer.name, kind: drawer.kind, location: "search_browse" })}
      className={`${shell} transition hover:-translate-y-0.5 hover:border-[var(--tag)] hover:shadow-[0_12px_24px_-16px_rgba(31,27,22,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tag)]`}
    >
      {face}
    </Link>
  );
}

/** Three overlapping covers; tinted blanks stand in when a drawer has none. */
function CoverFan({ covers, tint }: { covers: BrowseDrawer["covers"]; tint: string }) {
  const slots = [0, 1, 2].map((i) => covers[i] ?? null);
  return (
    <span aria-hidden className="flex shrink-0">
      {slots.map((c, i) => (
        <span
          key={c?.id ?? i}
          className="relative -ml-3 block h-[52px] w-[35px] overflow-hidden rounded-[3px] ring-2 ring-surface first:ml-0"
          style={{ background: c?.cover_color ? mixHex(c.cover_color, palette.ink, 0.35) : mixHex(tint, palette.paper, i * 0.25), zIndex: 3 - i }}
        >
          {c?.cover_url ? <Image src={c.cover_url} alt="" fill sizes="36px" unoptimized={isOurCover(c.cover_url)} className="object-cover" /> : null}
        </span>
      ))}
    </span>
  );
}
