import "server-only";

import {
  type BookLike,
  createBooksydeClient,
  type GoodreadsBook,
  type GoogleBooksMatch,
  goodreadsSearchTitle,
  type OpenLibraryBook,
  searchGoogleBooks,
  searchOpenLibrary,
  searchOpenLibraryBooks,
} from "@booksyde/shared";
import { importGoogleBooksVolume } from "./google-books-import";
import { findCatalogueMatch, importOpenLibraryWork, userAgent } from "./open-library-import";
import { supabaseKey, supabaseUrl } from "./supabase/env";

/*
 * Finding the Booksyde work for a row of a Goodreads export. Only the ISBN,
 * title and author from the visitor's file are used, and only to look things
 * up: anything added to the catalogue comes from Open Library or, for books
 * Open Library doesn't have yet, Google Books.
 *
 * In order, cheapest first: our editions by ISBN; our works by title and
 * author; Open Library by ISBN, then by title and author; Google Books the same way.
 */

function publicClient() {
  return createBooksydeClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
}

/** ISBN-13 → ISBN-10, for editions only stored under the older number. */
function isbn13To10(isbn13: string) {
  if (!isbn13.startsWith("978")) return null;
  const body = isbn13.slice(3, 12);
  const sum = [...body].reduce((acc, ch, i) => acc + Number(ch) * (10 - i), 0);
  const check = (11 - (sum % 11)) % 11;
  return body + (check === 10 ? "X" : String(check));
}

/** The works we hold for any of these ISBN-13s (by ISBN-13 or the matching ISBN-10), in one query. */
export async function heldByIsbn(isbn13s: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const thirteens = [...new Set(isbn13s)];
  if (!thirteens.length) return found;
  const tens = new Map(thirteens.flatMap((i) => (isbn13To10(i) ? [[isbn13To10(i)!, i] as const] : [])));
  const filter = [`isbn_13.in.(${thirteens.join(",")})`, ...(tens.size ? [`isbn_10.in.(${[...tens.keys()].join(",")})`] : [])].join(",");
  const { data, error } = await publicClient().from("editions").select("work_id, isbn_13, isbn_10").or(filter).limit(thirteens.length * 3);
  if (error) throw error;
  for (const e of data ?? []) {
    const isbn = e.isbn_13 && thirteens.includes(e.isbn_13) ? e.isbn_13 : e.isbn_10 ? tens.get(e.isbn_10) : undefined;
    if (isbn && !found.has(isbn)) found.set(isbn, e.work_id);
  }
  return found;
}

/*
 * Matching. Goodreads and the outside catalogues spell the same book in
 * different ways: "&" or "and", a marketing subtitle on the Kindle edition
 * ("Pucking Around: A Why Choose Hockey Romance"), "Mistborn: The Final
 * Empire" for Open Library's "The Final Empire", "Prince Harry" for "Prince
 * Harry, Duke of Sussex", "Dostoyevsky" for "Dostoevsky". The title still has
 * to agree exactly once those are evened out, and so does an author.
 */

const words = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const key = (s: string) => words(s).replace(/^(the|a|an) /, "").replace(/ /g, "");

/** The ways a title might be filed: whole, before its subtitle, and the subtitle alone ("Mistborn: The Final Empire"). */
function titleKeys(title: string) {
  const whole = goodreadsSearchTitle(title).replace(/\s*\([^()]*\)\s*$/, "");
  const [main, ...rest] = whole.split(/\s*[:;]\s*/);
  const keys = { whole: key(whole), main: key(main), sub: rest.length ? key(rest.join(" ")) : "" };
  return keys;
}

/** 0 when the titles differ; 2 when one is the other's whole title; 1 when they only share the part before a subtitle. */
function titleAgreement(a: string, b: string) {
  const x = titleKeys(a);
  const y = titleKeys(b);
  const ours = new Set([x.whole, x.main, x.sub].filter((k) => k.length >= 2));
  const theirs = [y.whole, y.main, y.sub].filter((k) => k.length >= 2);
  const shared = theirs.filter((k) => ours.has(k));
  if (!shared.length) return 0;
  return shared.some((k) => k === x.whole || k === y.whole) ? 2 : 1;
}

function editDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

const nameWords = (name: string) =>
  words(name)
    .split(" ")
    .filter((w) => w.length > 1 && !["jr", "sr", "ii", "iii", "phd", "md", "duke", "of"].includes(w));

/** Same person, allowing for spelling: a shared surname, one's surname inside the other's name, or a transliteration. */
function sameAuthor(a: string, b: string) {
  const x = nameWords(a);
  const y = nameWords(b);
  const sx = x.at(-1);
  const sy = y.at(-1);
  if (!sx || !sy) return false;
  if (sx === sy || y.includes(sx) || x.includes(sy)) return true;
  const shorter = Math.min(sx.length, sy.length);
  return shorter >= 5 && editDistance(sx, sy) <= (shorter >= 8 ? 2 : 1);
}

const authorsAgree = (ours: string[], theirs: string[]) => ours.some((a) => theirs.some((b) => sameAuthor(a, b)));

/** For findCatalogueMatch: the same title, evened out, and an author in common (an authorless held work never counts). */
export function goodreadsAgrees(held: BookLike, book: BookLike) {
  return titleAgreement(book.title, held.title) > 0 && authorsAgree(book.authors, held.authors);
}

/** The best of these that is this book: the closest title, then the most-read. */
function bestMatch<T>(wanted: BookLike, hits: T[], asBook: (hit: T) => BookLike, readers: (hit: T) => number = () => 0) {
  return hits
    .map((hit, order) => ({ hit, order, book: asBook(hit) }))
    .filter(({ book }) => book.authors.length > 0 && authorsAgree(wanted.authors, book.authors))
    .map((h) => ({ ...h, agreement: titleAgreement(wanted.title, h.book.title) }))
    .filter((h) => h.agreement > 0)
    .sort((a, b) => b.agreement - a.agreement || readers(b.hit) - readers(a.hit) || a.order - b.order)[0]?.hit;
}

const olBook = (b: OpenLibraryBook) => ({ title: b.title, authors: b.authors.map((a) => a.name) });

/** What the resolver does with a match it found outside the catalogue; swapped out for a dry run. */
export type ResolveDeps = {
  importOpenLibrary: (olid: string) => Promise<string | null>;
  importGoogle: (volume: GoogleBooksMatch) => Promise<string | null>;
  /** Works we hold by ISBN-13, when the caller has looked up the whole batch already. */
  heldIsbns?: Map<string, string>;
};


export type MatchedVia = "held_isbn" | "held_title" | "ol_isbn" | "ol_title" | "google";
export type Resolution = { workId: string | null; via: MatchedVia | null };

/** Google refuses for a while once its daily quota is spent; don't ask again until this time. */
let googleRestingUntil = 0;

async function askGoogle(query: Parameters<typeof searchGoogleBooks>[0]) {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey || Date.now() < googleRestingUntil) return [];
  try {
    return await searchGoogleBooks(query, apiKey, { cache: "no-store" });
  } catch (e) {
    // Out of quota (or being told to slow down): carry on without Google for a while.
    if (/\((429|403)\)/.test(String(e))) googleRestingUntil = Date.now() + 10 * 60_000;
    else console.error("Google Books search failed", e);
    return [];
  }
}

/**
 * The Booksyde work for a Goodreads row, adding the book from Open Library
 * (or Google Books) if we don't hold it yet. `workId` is null when no
 * confident match turns up. Throws when Open Library can't be reached and
 * nothing else found the book, so the caller can tell "not found" from "couldn't check".
 */
export async function resolveGoodreadsBook(book: GoodreadsBook, options: Partial<ResolveDeps> = {}): Promise<Resolution> {
  const deps: ResolveDeps = { importOpenLibrary: (olid) => importOpenLibraryWork(olid), importGoogle: importGoogleBooksVolume, ...options };
  const done = (workId: string | null, via: MatchedVia) => (workId ? { workId, via } : null);
  const isbn = book.isbn13;

  if (isbn) {
    const held = deps.heldIsbns ? deps.heldIsbns.get(isbn) : (await heldByIsbn([isbn])).get(isbn);
    if (held) return { workId: held, via: "held_isbn" };
  }

  // Title alone is too loose to file a book under, so title matching needs an author.
  const title = goodreadsSearchTitle(book.title).replace(/\s*\([^()]*\)\s*$/, "");
  const searchTitle = title.split(/\s*[:;]\s*/)[0] || title;
  const wanted = book.author ? { title, authors: [book.author] } : null;

  if (wanted) {
    // Our catalogue may file it under "and" where Goodreads has "&", or the other way round.
    const spellings = [...new Set([searchTitle, searchTitle.replace(/\s+&\s+/g, " and "), searchTitle.replace(/\s+and\s+/gi, " & ")])];
    for (const spelling of spellings) {
      const held = await findCatalogueMatch({ title: spelling, authors: wanted.authors }, (h, b) => goodreadsAgrees(h, { ...b, title }));
      if (held) return { workId: held.id, via: "held_title" };
    }
  }

  // Open Library by ISBN first (exact), then by title and author. If it can't be reached, Google Books may still
  // know the book; only if nothing turns up is the failure passed on, so the row reads "couldn't check", not "not found".
  let openLibraryFailure: unknown = null;
  try {
    const found = await fromOpenLibrary(book, isbn, wanted, searchTitle, deps);
    if (found) return found;
  } catch (e) {
    openLibraryFailure = e;
  }
  if (!wanted || !book.author) {
    if (openLibraryFailure) throw openLibraryFailure;
    return { workId: null, via: null };
  }

  // Not on Open Library (common for new and self-published books): Google Books, by ISBN, then title and author.
  const english = (v: GoogleBooksMatch) => (v.language === "en" ? 1 : 0);
  const byIsbn = isbn ? await askGoogle({ isbn }) : [];
  // An ISBN names one book, but Google sometimes files one under the wrong volume: the title or an author must agree.
  let volume = byIsbn.find((v) => titleAgreement(title, v.title) > 0 || authorsAgree(wanted.authors, v.authors));
  if (!volume) {
    const byTitle = await askGoogle({ title: searchTitle, author: book.author });
    volume = bestMatch(wanted, byTitle, (v) => v, english);
  }
  if (volume) {
    const found = done(await deps.importGoogle(volume), "google");
    if (found) return found;
  }
  if (openLibraryFailure) throw openLibraryFailure;
  return { workId: null, via: null };
}

/** The Open Library half of resolveGoodreadsBook: by ISBN, then fielded title and author, then free text. Throws if Open Library can't be read. */
async function fromOpenLibrary(
  book: GoodreadsBook,
  isbn: string | null,
  wanted: BookLike | null,
  searchTitle: string,
  deps: ResolveDeps,
): Promise<Resolution | null> {
  const done = (workId: string | null, via: MatchedVia) => (workId ? { workId, via } : null);
  if (isbn) {
    const [hit] = await searchOpenLibrary(isbn, 1, userAgent);
    const found = hit && done(await deps.importOpenLibrary(hit.olid), "ol_isbn");
    if (found) return found;
  }
  if (!wanted || !book.author) return null;

  // Fielded search copes with "&" and stray words; free text catches the rest.
  let hits = await searchOpenLibraryBooks({ title: searchTitle, author: book.author, limit: "10" }, userAgent);
  let hit = bestMatch(wanted, hits, olBook, (b) => b.readers);
  if (!hit) {
    const surname = nameWords(book.author).at(-1) ?? book.author;
    hits = await searchOpenLibraryBooks({ q: `${words(searchTitle)} ${surname}`, limit: "10" }, userAgent);
    hit = bestMatch(wanted, hits, olBook, (b) => b.readers);
  }
  return hit ? done(await deps.importOpenLibrary(hit.olid), "ol_title") : null;
}
