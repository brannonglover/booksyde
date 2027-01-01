import "server-only";

import {
  createBooksydeClient,
  getAuthor as getAuthorFor,
  getAuthorNews,
  getAuthorUpdates as getAuthorUpdatesFor,
  getDiscoverShelves as getDiscoverShelvesFor,
  getFeaturedBook as getFeaturedBookFor,
  type FeaturedBook,
  toFeatured,
  getMoreLikeThis,
  getNightstand,
  getRatingDistribution,
  getSeriesShelf,
  getShelfCounts,
  getWishBooks,
  getWork,
  getWiderStacksPicks as getWiderStacksPicksFor,
  getWorkReviews,
  getBrowseDrawers as getBrowseDrawersFor,
  getMoodTags,
  getTagDrawers,
  getTrendingWorks,
  googleAsStacks,
  isNamed,
  linkToCatalogue,
  namesExactly,
  searchAuthors,
  searchCatalog,
  searchGoogleBooks,
  searchOpenLibrary,
  searchReaders,
} from "@booksyde/shared";
import type { WiderStacksBook } from "@booksyde/shared";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { bestsellerAsFeatured, bestsellerOfTheDay } from "./bestsellers";
import { supabaseKey, supabaseUrl } from "./supabase/env";

/*
 * Public catalog reads. They use a cookie-less client (what any visitor can
 * see), so results can be cached and shared between visitors. Anything
 * personal (your shelf status) is fetched in the browser instead.
 */

function publicClient() {
  return createBooksydeClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The work with authors, editions and tags; null if there's no such book. */
export async function getBook(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`work:${id}`);
  if (!UUID.test(id)) return null;
  const work = await getWork(publicClient(), id);
  // Found at an old address: a change to the book we kept has to reach it too.
  if (work && work.id !== id) cacheTag(`work:${work.id}`);
  return work;
}

/** The books in a series that we hold, in reading order. Adding a book to the catalogue can add to it. */
export async function getSeriesBooks(seriesId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`series:${seriesId}`, "catalog-search");
  if (!UUID.test(seriesId)) return [];
  return getSeriesShelf(publicClient(), seriesId);
}

const AUTHOR_SLUG = /^[a-z0-9-]{1,80}$/;

/** An author, by id or readable address, and their books; null if there's no such author. Adding a book to the catalogue can add to it. */
export async function getAuthorPage(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog-search");
  if (!UUID.test(id) && !AUTHOR_SLUG.test(id)) return null;
  const author = await getAuthorFor(publicClient(), id);
  // Tagged by id whichever address was used, so a change reaches both.
  if (author) cacheTag(`author:${author.id}`);
  return author;
}

/** An author's current stories. The news job writes once a day. */
export async function getAuthorStories(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`author:${id}`, "news");
  if (!UUID.test(id)) return [];
  return getAuthorNews(publicClient(), id, 6);
}

/** An author's own updates, newest first. Refreshed whenever they or an admin change one. */
export async function getAuthorUpdates(id: string, limit: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(`author:${id}`);
  if (!UUID.test(id)) return [];
  return getAuthorUpdatesFor(publicClient(), id, limit);
}

/** Ratings, reviews and shelf counts change more often than the book itself. */
export async function getBookCommunity(id: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`work:${id}`, `work:${id}:community`);
  const client = publicClient();
  const [distribution, reviews, shelves] = await Promise.all([
    getRatingDistribution(client, id),
    getWorkReviews(client, id, 6),
    getShelfCounts(client, id),
  ]);
  return { distribution, reviews, shelves };
}

/** What readers have open right now, for the home page. Reading shelves move often. */
export async function getNightstandBooks(limit = 5) {
  "use cache";
  cacheLife("minutes");
  cacheTag("nightstand");
  return getNightstand(publicClient(), limit);
}

export { toFeatured, type FeaturedBook } from "@booksyde/shared";

/** The home page's pick of the day (see getFeaturedBook in @booksyde/shared). */
export async function getFeaturedBook(): Promise<FeaturedBook | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("featured");
  const client = publicClient();
  return getFeaturedBookFor(client, {
    // Before Booksyde has a crowd: a current bestseller, as its catalogue page when we have it
    // (by ISBN here; getFeaturedBook tries the title and author after).
    beforeCrowd: async (day) => {
      const pick = await bestsellerOfTheDay(day);
      if (!pick) return null;
      return (await findInCatalogue(pick.isbn13 ? [pick.isbn13] : [])) ?? bestsellerAsFeatured(pick);
    },
  });
}

/** A book we hold with a cover, by any of its ISBN-13s, so a pick can link to its own page; null if we don't. */
export async function findInCatalogue(isbns: string[]): Promise<FeaturedBook | null> {
  if (!isbns.length) return null;
  const { data } = await publicClient().from("editions").select("work_id").in("isbn_13", isbns.slice(0, 40)).limit(1);
  const work = data?.[0] ? await getBook(data[0].work_id) : null;
  return work?.cover_url ? toFeatured(work) : null;
}

/**
 * A pick found elsewhere as its catalogue page when we hold it: by ISBN, else
 * by title and author. A pick we don't hold comes back as it was (no id), for a search.
 */
export async function inCatalogue(pick: FeaturedBook, isbns: string[] = []): Promise<FeaturedBook> {
  return (await findInCatalogue(isbns).catch(() => null)) ?? linkToCatalogue(publicClient(), pick);
}

/** The most-shelved books, as candidates to try in the hero preview. */
export async function getPreviewCandidates(limit = 16) {
  "use cache";
  cacheLife("hours");
  cacheTag("featured");
  return getTrendingWorks(publicClient(), limit);
}

/** Any book as a featured book, for the hero preview. */
export async function getFeaturedById(id: string): Promise<FeaturedBook | null> {
  const book = await getBook(id);
  return book ? toFeatured(book) : null;
}

export async function getSimilarBooks(id: string, limit = 6) {
  "use cache";
  cacheLife("hours");
  cacheTag(`work:${id}`);
  return getMoreLikeThis(publicClient(), id, limit);
}

/** The public half of the Discover page (see getDiscoverShelves in @booksyde/shared). */
export async function getDiscoverShelves() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog-drawers", "discover");
  return getDiscoverShelvesFor(publicClient());
}

const TAG = /^[a-z0-9-]{1,40}$/;

/** Read `?q=…&tags=a,b` into a clean query (at most 5 well-formed tag slugs). */
export function parseSearch(params: Record<string, string | string[] | undefined>) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = first(params.q).trim().slice(0, 300); // room for a description, for the librarian
  const tags = [
    ...new Set(
      first(params.tags)
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => TAG.test(t)),
    ),
  ].slice(0, 5);
  return { q, tags };
}

/** Books, authors and readers for a catalogue search. */
export async function searchEverything(q: string, tags: string[]) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog-search");
  const client = publicClient();
  const [books, authors, readers] = await Promise.all([
    searchCatalog(client, { q, tags, limit: 40 }),
    q ? searchAuthors(client, q) : [],
    q ? searchReaders(client, q) : [],
  ]);
  return { books, authors, readers };
}

/** Books for a reader who says how they'd like one to feel (see getWishBooks in @booksyde/shared). */
export async function getWishShelf(tags: string[]) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog-drawers", "catalog-search");
  return getWishBooks(publicClient(), tags);
}

/** The subject drawers (moods, genres, tropes…) and how full each one is. */
export async function getDrawers() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog-drawers");
  return getTagDrawers(publicClient());
}

/** The moods readers can vote for on a book. */
export async function getMoods() {
  "use cache";
  cacheLife("days");
  cacheTag("catalog-drawers");
  return getMoodTags(publicClient());
}

/** The mood and genre drawers with a few covers each, for the browse cards. */
export async function getBrowseDrawers() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog-drawers");
  return getBrowseDrawersFor(publicClient());
}

/**
 * Books beyond our own shelves for a query ("the wider stacks"): Open
 * Library's matches, led by Google Books' when the search names a book that
 * neither we nor Open Library have (new and self-published ones often reach
 * Google first). Null when Open Library can't be reached and Google has nothing.
 *
 * Open Library can take ten seconds to fail on common words ("the women"). If
 * it's slow Google is asked meanwhile, and the book named isn't kept waiting.
 */
export async function searchWiderStacks(q: string) {
  await connection(); // Timers and the clock below: only for a real request, never while prerendering.
  const asked = openLibraryStacks(q);
  const slow = Symbol("slow");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const early = await Promise.race([asked, new Promise<typeof slow>((done) => (timer = setTimeout(done, OPEN_LIBRARY_HEAD_START_MS, slow)))]);
  clearTimeout(timer);
  if (early !== slow && early?.some((b) => isNamed(q, b))) return early;

  const google = await googleForUnheld(q);
  if (early === slow && google.length) return google;
  const found = await asked;
  return google.length && !found?.some((b) => isNamed(q, b)) ? [...google, ...(found ?? [])] : found;
}

const OPEN_LIBRARY_HEAD_START_MS = 2500;

/** Google Books' answer when the search names a book we don't hold; empty when we do, or Google can't say. */
async function googleForUnheld(q: string): Promise<WiderStacksBook[]> {
  try {
    const { books } = await searchEverything(q, []);
    // An ISBN search only finds the book with that ISBN; any other has to be named.
    const isbn = /^[\d\s-]{9,}[\dx]$/i.test(q.trim());
    const held = books.some((b) => isbn || namesExactly(q, { title: b.title, subtitle: b.subtitle, authors: b.work_contributors.map((c) => c.authors.name) }));
    return held ? [] : await googleMatches(q);
  } catch (e) {
    // Out of quota (or being told to slow down): do without Google for a while.
    if (/\((429|403)\)/.test(String(e))) googleRestingUntil = Date.now() + 10 * 60_000;
    console.error("Google Books search failed", e);
    return [];
  }
}

/** Google refuses for a while once its daily quota is spent; don't ask again until this time. */
let googleRestingUntil = 0;

async function googleMatches(q: string) {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey || q.length < 3 || Date.now() < googleRestingUntil) return [];
  return googleBooksStacks(q);
}

/** Google's answer for a query, kept for hours to spare the quota. Throws (uncached) on failure. */
async function googleBooksStacks(q: string) {
  "use cache";
  cacheLife("hours");
  const isbn = q.replace(/[\s-]/g, "");
  const query = /^(\d{9}[\dx]|\d{13})$/i.test(isbn) ? { isbn } : { text: q };
  const init = { signal: AbortSignal.timeout(5000) };
  return googleAsStacks(q, await searchGoogleBooks(query, process.env.GOOGLE_BOOKS_API_KEY!, init, 10));
}

/**
 * Open Library's matches for a query, each with its Booksyde id when we
 * already hold that work; null when Open Library can't be reached. Open Library is often slow or briefly down, so a failed call is
 * tried once more, and a failure is never cached: the next search asks again
 * instead of reporting the stacks closed for hours.
 */
async function openLibraryStacks(q: string): Promise<WiderStacksBook[] | null> {
  try {
    return await widerStacksOnFile(q);
  } catch {
    try {
      return await widerStacksOnFile(q);
    } catch (e) {
      console.error("Open Library search failed", q, e);
      return null;
    }
  }
}

/** Throws when Open Library can't be reached, so the failure isn't cached. */
async function widerStacksOnFile(q: string) {
  "use cache";
  cacheLife("minutes");
  // Adding a book invalidates this, so its slip turns into a link straight away.
  cacheTag("catalog-search");
  const books = await openLibraryMatches(q);
  const { data } = await publicClient()
    .from("works")
    .select("id, open_library_id")
    .in(
      "open_library_id",
      books.map((b) => b.olid),
    );
  const onFile = new Map((data ?? []).map((w) => [w.open_library_id, w.id]));
  return books.map((b) => ({ ...b, workId: onFile.get(b.olid) ?? null }));
}

/** Open Library's answer for a query; slow and rarely changes, so it keeps for hours. Throws (uncached) on failure. */
async function openLibraryMatches(q: string) {
  "use cache";
  cacheLife("hours");
  return searchOpenLibrary(q, 9, { headers: { "User-Agent": "Booksyde/1.0 (https://www.booksyde.co)" } }, { skipForgotten: true });
}

/** Open Library picks for a reader who has outgrown our shelves (see @booksyde/shared). */
export async function getWiderStacksPicks(authors: string[], genres: string[]) {
  "use cache";
  cacheLife("hours");
  // Adding a request slip to the catalogue invalidates this, so the slip turns into a link.
  cacheTag("catalog-search");
  return getWiderStacksPicksFor(publicClient(), authors, genres, {
    headers: { "User-Agent": "Booksyde/1.0 (https://www.booksyde.co)" },
  });
}

export type { WiderStacksBook } from "@booksyde/shared";
