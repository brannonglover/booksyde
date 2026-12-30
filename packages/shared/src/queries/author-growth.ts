import type { BooksydeClient } from "../client";

/*
 * What authors see of how their readers are doing, and the links they share.
 * The database adds it all up (author_insights): totals only, never who.
 */

export type AuthorWeek = {
  /** Seven days, both included. */
  starts: string;
  ends: string;
  /** Null for weeks before we counted them. */
  views: number | null;
  clicks: number | null;
  /** Follows made that week, by readers who still follow. */
  follows: number;
  /** Visits from the author's own links. */
  visits: number;
};

export type BookInsights = {
  id: string;
  title: string;
  cover_url: string | null;
  cover_color: string | null;
  avg_rating: number;
  ratings_count: number;
  reviews: number;
  /** Everyone with it on a shelf. */
  readers: number;
  /** Null while fewer than SPLIT_FROM readers have it: a split that small could point at someone. */
  want: number | null;
  reading: number | null;
  finished: number | null;
  /** Shop links followed in the last 28 days. */
  clicks: number;
};

/** How many readers a book needs before its shelves are told apart (author_insights decides). */
export const SPLIT_FROM = 5;

/** Everything on an author's Insights page. Throws for anyone who doesn't manage them. */
export async function getAuthorInsights(client: BooksydeClient, authorId: string) {
  const { data, error } = await client.rpc("author_insights", { p_author: authorId });
  if (error) throw error;
  const { weeks, books, new_readers, counting_since } = data as unknown as {
    weeks: AuthorWeek[];
    books: BookInsights[];
    new_readers: number;
    counting_since: string;
  };

  const sum = (rows: AuthorWeek[], key: "views" | "clicks" | "follows" | "visits") => rows.reduce((n, w) => n + (w[key] ?? 0), 0);
  const last = weeks.slice(-4);
  const before = weeks.slice(-8, -4);
  /** The last 28 days, and the 28 before (null until we'd counted all of them). */
  const month = (key: "views" | "clicks" | "follows" | "visits") => ({
    now: sum(last, key),
    before: before.every((w) => w[key] !== null) ? sum(before, key) : null,
  });

  const split = books.filter((b) => b.want !== null);
  const ratings = books.reduce((n, b) => n + b.ratings_count, 0);
  return {
    weeks,
    books,
    /** The day visits and shop links began to be counted, while that's too recent to fill the last 28 days. */
    countingSince: counting_since > last[0].starts ? counting_since : null,
    /** Readers who joined through one of the author's links, ever. */
    newReaders: new_readers,
    month: { views: month("views"), clicks: month("clicks"), follows: month("follows"), visits: month("visits") },
    shelves: {
      want: split.reduce((n, b) => n + b.want!, 0),
      reading: split.reduce((n, b) => n + b.reading!, 0),
      finished: split.reduce((n, b) => n + b.finished!, 0),
      /** Books with readers, but too few to count above. */
      heldBack: books.filter((b) => b.readers > 0 && b.want === null).length,
      counted: split.length,
    },
    ratings,
    reviews: books.reduce((n, b) => n + b.reviews, 0),
    /** Across every rating of every book; null with none. */
    average: ratings ? books.reduce((n, b) => n + b.avg_rating * b.ratings_count, 0) / ratings : null,
  };
}

export type AuthorInsights = Awaited<ReturnType<typeof getAuthorInsights>>;

/** The query parameter on an author's own links, saying whose they are. */
export const FROM_PARAM = "from";

/** A page's address as the author shares it, so visits and new readers count towards them. */
export function promoPath(path: string, author: { id: string; slug?: string | null }) {
  return `${path}?${FROM_PARAM}=${author.slug ?? author.id}`;
}

/** Counts a visit from an author's link. Returns the author, or null when it isn't one, or is the author themself. */
export async function countPromoVisit(client: BooksydeClient, from: string): Promise<string | null> {
  const { data } = await client.rpc("count_promo_visit", { p_from: from });
  return data ?? null;
}

/** Notes whose link the signed-in reader, who has just joined, came through. Returns the author if it counted. */
export async function recordAuthorReferral(client: BooksydeClient, from: string): Promise<string | null> {
  const { data, error } = await client.rpc("record_author_referral", { p_from: from });
  if (error) throw error;
  return data ?? null;
}
