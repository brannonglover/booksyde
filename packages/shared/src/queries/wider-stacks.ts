import { namesExactly } from "../schemas/hold";
import { isbn10To13, normalizeIsbn } from "../utils/isbn";
import type { WiderStacksBook } from "./discover";
import type { GoogleBooksMatch } from "./google-books";
import { type BookLike, isForgotten, sameBook } from "./open-library";

/*
 * What a search shows from beyond our own shelves, and where. Web and mobile
 * both use these, so the two put the same book first.
 */

const asBook = (b: WiderStacksBook): BookLike => ({ title: b.title, subtitle: b.subtitle, authors: b.authors.map((a) => a.name) });

/** The ISBN-13 a search is, or null when it isn't one. */
function searchedIsbn(q: string) {
  const isbn = normalizeIsbn(q);
  return isbn.length === 13 ? isbn : isbn.length === 10 ? isbn10To13(isbn) : null;
}

/** Whether this book from the wider stacks is the one the search names, by title (and author) or by ISBN. */
export function isNamed(q: string, book: WiderStacksBook) {
  const isbn = searchedIsbn(q);
  return isbn ? book.isbns.includes(isbn) : namesExactly(q, asBook(book));
}

/** With the book named already on our shelves, a namesake needs this many Open Library readers to go up beside it. */
const NAMESAKE_READERS = 25;

/**
 * Books from the wider stacks that go above our looser matches: the one the
 * search names, when we don't hold it. If we do hold a book by that name, only
 * a well-read namesake by someone else joins it.
 */
export function namedInStacks(q: string, found: WiderStacksBook[], held: BookLike[], max = 3) {
  const holdsIt = held.some((b) => namesExactly(q, b));
  const out: WiderStacksBook[] = [];
  for (const book of found) {
    if (!isNamed(q, book) || (holdsIt && book.readers < NAMESAKE_READERS)) continue;
    if ([...held, ...out.map(asBook)].some((b) => sameBook(b, asBook(book)))) continue;
    out.push(book);
    if (out.length === max) break;
  }
  return out;
}

/**
 * Google Books' answers to a search, as wider-stacks books: only the book the
 * search names, since the rest of what Google returns is mostly summaries,
 * box sets and books that mention it. Each edition is its own volume there,
 * so one is kept per book: one with a cover and an ISBN if there is one.
 */
export function googleAsStacks(q: string, volumes: GoogleBooksMatch[]): WiderStacksBook[] {
  const whole = (v: GoogleBooksMatch) => (v.coverUrl ? 2 : 0) + (v.isbns.length ? 1 : 0);
  const books = volumes
    .filter((v) => v.authors.length > 0 && (!v.language || v.language === "en"))
    .sort((a, b) => whole(b) - whole(a))
    .map(
      (v): WiderStacksBook => ({
        olid: `google-${v.id}`,
        googleId: v.id,
        coverUrl: v.coverUrl,
        workId: null,
        title: v.title,
        subtitle: v.subtitle,
        authors: v.authors.slice(0, 3).map((name) => ({ name, olid: null })),
        year: v.year,
        coverId: null,
        isbn13: v.isbns[0] ?? null,
        isbns: v.isbns,
        editionCount: 1,
        readers: 0,
        pages: v.pageCount,
        subjects: v.categories,
        series: null,
        languages: [],
      }),
    );
  const out: WiderStacksBook[] = [];
  for (const book of books) {
    // Google knows no readers, so a bare title only passes for a book new enough not to need them.
    if (!isNamed(q, book) || (isForgotten(book) && !searchedIsbn(q))) continue;
    if (!out.some((b) => sameBook(asBook(b), asBook(book)))) out.push(book);
  }
  return out.slice(0, 3);
}
