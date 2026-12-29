import "server-only";

import {
  type BooksydeClient,
  getGoogleBooksByAuthor,
  type GoogleBooksMatch,
  NOT_A_BOOK,
  searchGoogleBooks,
  searchOpenLibraryBooks,
  titleKey,
} from "@booksyde/shared";
import { inspectCover } from "./covers";
import { importGoogleBooksVolume } from "./google-books-import";
import { authorNameKey, importOpenLibraryWork, userAgent } from "./open-library-import";

/*
 * New and forthcoming books by one author, for the news job (see news.ts),
 * and adding them to the catalogue.
 *
 * Titles come from Google Books and Open Library: neither lists everything.
 * Both also hold working titles, special editions, translations and reprints
 * of old books, so a title only counts once Google Books has an English volume
 * of it by that author with a description, and neither source knows an edition
 * from years ago.
 */

const DAY = 86_400_000;
const init = { ...userAgent, cache: "no-store" as const };

export type NewRelease = {
  title: string;
  /** "2026-03-04"; null when Google only has the year. */
  date: string | null;
  year: number;
  volume: GoogleBooksMatch;
  /** Open Library's work for it, if it has one yet. */
  olid: string | null;
};

type Author = { name: string; open_library_id: string | null };

/** Another edition of a book rather than a new one. */
const EDITION = /\beditions?\b|\b(deluxe|collector['’]?s|anniversary|illustrated|large print|movie tie-in|sprayed)\b/i;
/** Part of a book, given away ahead of it: right title, wrong ISBN, cover and blurb. */
const EXTRACT = /\b(sampler|preview|excerpt|extract|chapters)\b/i;
/** "Women's Murder Club 26": a series and a number, standing in for a title that isn't announced yet. */
const WORKING_TITLE = /\D\s#?\d{1,3}$|\buntitled\b|\btitle tb[acd]\b|\bnot book\b/i;
/** A blurb shorter than this is a placeholder. */
const MIN_DESCRIPTION = 150;

const looksLikeNewBook = (title: string) => !NOT_A_BOOK.test(title) && !EDITION.test(title) && !WORKING_TITLE.test(title);

/** Google can put the series in front: "From the World of Percy Jackson: The Wild Zone" is The Wild Zone. */
const isTitled = (volumeTitle: string, key: string) => titleKey(volumeTitle) === key || titleKey(volumeTitle.split(": ").pop() ?? "") === key;

/** Google allows about 100 requests a minute; one every 700ms stays under it. */
const GOOGLE_GAP_MS = 700;
let nextGoogleCall = 0;
async function googleTurn() {
  const wait = Math.max(0, nextGoogleCall - Date.now());
  nextGoogleCall = Date.now() + wait + GOOGLE_GAP_MS;
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
}

const yearOf = (ms: number) => new Date(ms).getUTCFullYear();

/** Titles that might be new books by this author, out since the start of `since`'s year or due by `until`. */
async function candidates(author: Author, googleKey: string, since: number, until: number) {
  const fromYear = yearOf(since);
  const [google, openLibrary] = await Promise.all([
    googleTurn().then(() => getGoogleBooksByAuthor(author.name, googleKey, init)),
    author.open_library_id
      ? searchOpenLibraryBooks(
          { q: `author_key:${author.open_library_id} AND first_publish_year:[${fromYear} TO ${yearOf(until)}]`, limit: "20" },
          init,
        )
      : [],
  ]);
  const key = authorNameKey(author.name);
  const titles = new Map<string, string>();
  const add = (title: string) => {
    if (looksLikeNewBook(title) && titleKey(title) && !titles.has(titleKey(title))) titles.set(titleKey(title), title);
  };
  for (const v of google) {
    const at = Date.parse(v.publishedDate);
    if (v.authors.some((a) => authorNameKey(a) === key) && Number(v.publishedDate.slice(0, 4)) >= fromYear && at <= until) add(v.title);
  }
  for (const b of openLibrary) if (b.authors[0]?.olid === author.open_library_id) add(b.title);
  return [...titles.values()];
}

/** The book, if both sources bear out that it's real and new; otherwise null. */
async function confirm(title: string, author: Author, googleKey: string, since: number, until: number): Promise<NewRelease | null> {
  const key = titleKey(title);
  const name = authorNameKey(author.name);
  const [found, works] = await Promise.all([
    googleTurn().then(() => searchGoogleBooks({ title, author: author.name }, googleKey, init, 10)),
    searchOpenLibraryBooks({ title, author: author.name, limit: "5" }, init),
  ]);
  const volumes = found.filter((v) => v.year && v.authors.some((a) => authorNameKey(a) === name) && isTitled(v.title, key));
  const records = works.filter((w) => titleKey(w.title) === key);
  const oldest = Math.min(...volumes.map((v) => v.year!), ...records.flatMap((w) => w.year ?? []));
  if (oldest < yearOf(since)) return null;

  const when = (v: GoogleBooksMatch) => v.publishedDate ?? `${v.year}-12-31`;
  const volume = volumes
    .filter((v) => v.language === "en" && (v.description?.length ?? 0) >= MIN_DESCRIPTION && !EDITION.test(v.title) && !EXTRACT.test(v.title))
    .sort((a, b) => when(a).localeCompare(when(b)))[0];
  if (!volume || Date.parse(when(volume)) > until) return null;
  const olid = records.sort((a, b) => b.editionCount - a.editionCount)[0]?.olid ?? null;
  // Open Library often has titles in sentence case; publishers send Google theirs as printed.
  const printed = volume.title.toLowerCase() === title.toLowerCase() ? volume.title : title;
  return { title: printed, date: volume.publishedDate, year: volume.year!, volume, olid };
}

/**
 * This author's new books: out this year (or in the last `behindDays`, early
 * in January) or due within `aheadDays`. Titles in `heldKeys` (by titleKey)
 * are left out. Throws when either source can't be reached, so the caller can
 * try the author again.
 */
export async function findNewReleases(
  author: Author,
  googleKey: string,
  { now, behindDays, aheadDays, heldKeys }: { now: number; behindDays: number; aheadDays: number; heldKeys: Set<string> },
): Promise<NewRelease[]> {
  const since = now - behindDays * DAY;
  const until = now + aheadDays * DAY;
  const releases: NewRelease[] = [];
  for (const title of await candidates(author, googleKey, since, until)) {
    if (heldKeys.has(titleKey(title))) continue;
    const release = await confirm(title, author, googleKey, since, until);
    if (release) releases.push(release);
  }
  return releases;
}

/** Adds a confirmed release to the catalogue (or finds it there) and returns its work id; null if it can't be added. */
export async function importRelease(db: BooksydeClient, { title, volume, olid }: NewRelease): Promise<string | null> {
  const workId =
    (olid ? await importOpenLibraryWork(olid, { coverUrl: volume.coverUrl, isbns: volume.isbns }) : null) ??
    (await importGoogleBooksVolume({ ...volume, title }));
  // When it comes out, unless the catalogue already says (an author may have told us).
  if (workId && volume.publishedDate) {
    const { error } = await db.from("works").update({ release_date: volume.publishedDate }).eq("id", workId).is("release_date", null);
    if (error) console.error("News: couldn't date", workId, error);
  }
  if (!workId || !olid) return workId;

  // Open Library's records of new books are often bare: fill the gaps from Google.
  const { data: work } = await db.from("works").select("title, description, cover_url, first_published_year").eq("id", workId).maybeSingle();
  if (!work) return workId;
  const cover = !work.cover_url && volume.coverUrl && (await inspectCover(volume.coverUrl, userAgent)).ok ? volume.coverUrl : null;
  const gaps = {
    ...(work.title !== title && work.title.toLowerCase() === title.toLowerCase() ? { title } : {}),
    ...(work.description ? {} : { description: volume.description }),
    ...(work.first_published_year ? {} : { first_published_year: volume.year }),
    ...(cover ? { cover_url: cover, cover_source: "google_books" as const } : {}),
  };
  if (Object.keys(gaps).length) {
    const { error } = await db.from("works").update(gaps).eq("id", workId);
    if (error) console.error("News: couldn't fill in", workId, error);
  }
  return workId;
}
