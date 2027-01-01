import type { BooksydeClient } from "../client";

export type YearSpine = {
  workId: string;
  title: string;
  pages: number | null;
  /** The book's most-voted genre, for colouring its spine. */
  genre: string | null;
};

export type YearCover = { title: string; author: string; cover_url: string | null; cover_color: string | null };

/** What a reader would tell a friend about their year. */
export type YearHighlights = {
  /** The book they rated highest (4 stars or more); the most recently finished, if several tie. */
  favorite: { title: string; author: string; rating: number } | null;
  longest: { title: string; pages: number } | null;
  /** The genre most of their books belong to, when at least two do. */
  genre: { name: string; books: number } | null;
  /** Covers for the picture they share, best-rated first. */
  covers: YearCover[];
};

export type YearInBooks = {
  year: number;
  /** The calendar year has ended, so these are its final numbers. */
  over: boolean;
  /** Whose year this is: the signed-in reader's, or everyone's on Booksyde. */
  scope: "mine" | "everyone";
  books: number;
  pages: number;
  /** The most recently finished books, newest first. */
  spines: YearSpine[];
  /** Only for a reader's own year, when asked for. */
  highlights: YearHighlights | null;
};

/** Finished books are only fetched up to this many; past it, page totals undercount. */
const ROW_LIMIT = 1000;

/**
 * Everyone's year stays empty until this many different readers have finished
 * a book in it; with fewer, the "community" shelf is really one person's.
 * Matches public.min_crowd() in the database.
 */
export const MIN_CROWD = 5;

/** How many covers the shared picture has room for. */
const SHARED_COVERS = 6;
/** Stars a book needs before we call it a favorite. */
const FAVORITE_RATING = 4;

/**
 * Books finished in a calendar year (UTC; this one unless told otherwise) and the pages in them, plus a spine
 * for each recent one. With a `userId`, that reader's year; without, everyone's
 * (only readers the viewer may see, per row-level security), and empty until
 * at least MIN_CROWD of them have finished something.
 */
export async function getYearInBooks(
  client: BooksydeClient,
  {
    userId,
    spines: spineCount = 60,
    year = new Date().getUTCFullYear(),
    highlights: wantHighlights = false,
  }: { userId?: string | null; spines?: number; year?: number; highlights?: boolean } = {},
): Promise<YearInBooks> {
  const over = year < new Date().getUTCFullYear();
  let query = client
    .from("user_books")
    .select(
      "user_id, finished_at, page_count, works ( id, title, cover_url, cover_color, editions ( page_count ), work_tags ( votes, tags ( slug, name, kind ) ), work_contributors ( role, position, authors ( name ) ) )",
      { count: "exact" },
    )
    .eq("status", "read")
    .gte("finished_at", `${year}-01-01T00:00:00Z`)
    .lt("finished_at", `${year + 1}-01-01T00:00:00Z`)
    .order("finished_at", { ascending: false })
    .limit(ROW_LIMIT);
  if (userId) query = query.eq("user_id", userId);
  const [{ data, count, error }, ratings] = await Promise.all([
    query,
    userId && wantHighlights ? getHighRatings(client, userId) : null,
  ]);
  if (error) throw error;

  if (!userId && new Set((data ?? []).map((row) => row.user_id)).size < MIN_CROWD) {
    return { year, over, scope: "everyone", books: 0, pages: 0, spines: [], highlights: null };
  }

  // A reader's own count for their copy beats the catalog's.
  const finished = (data ?? []).flatMap((row) => (row.works ? [{ ...row.works, mine: row.page_count }] : []));
  const genreNames = new Map<string, string>();
  const spines: YearSpine[] = finished.map((w) => {
    const counts = w.editions.map((e) => e.page_count).filter((n): n is number => n != null);
    const genre = w.work_tags
      .filter((t) => t.votes > 0 && t.tags.kind === "genre")
      .sort((a, b) => b.votes - a.votes)[0]?.tags;
    if (genre) genreNames.set(genre.slug, genre.name);
    return { workId: w.id, title: w.title, pages: w.mine ?? (counts.length ? Math.max(...counts) : null), genre: genre?.slug ?? null };
  });

  return {
    year,
    over,
    scope: userId ? "mine" : "everyone",
    books: count ?? spines.length,
    pages: spines.reduce((sum, s) => sum + (s.pages ?? 0), 0),
    spines: spines.slice(0, spineCount),
    highlights: ratings ? pickHighlights() : null,
  };

  function pickHighlights(): YearHighlights {
    // Array sorts keep ties in order, so equal ratings stay newest first.
    const ranked = finished
      .map((w) => ({
        title: w.title,
        author:
          w.work_contributors.filter((c) => c.role === "author" && c.authors).sort((a, b) => a.position - b.position)[0]?.authors
            ?.name ?? "",
        cover_url: w.cover_url,
        cover_color: w.cover_color,
        rating: ratings?.get(w.id) ?? 0,
      }))
      .sort((a, b) => b.rating - a.rating);
    const best = ranked[0];
    const longest = spines.reduce<YearSpine | null>((top, s) => ((s.pages ?? 0) > (top?.pages ?? 0) ? s : top), null);
    const perGenre = new Map<string, number>();
    for (const s of spines) if (s.genre) perGenre.set(s.genre, (perGenre.get(s.genre) ?? 0) + 1);
    const [slug, most] = [...perGenre].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    return {
      favorite: best && best.rating >= FAVORITE_RATING ? { title: best.title, author: best.author, rating: best.rating } : null,
      longest: longest?.pages ? { title: longest.title, pages: longest.pages } : null,
      genre: most >= 2 ? { name: genreNames.get(slug) ?? slug, books: most } : null,
      // Real covers first: they make the better picture.
      covers: [...ranked.filter((b) => b.cover_url), ...ranked.filter((b) => !b.cover_url)]
        .slice(0, SHARED_COVERS)
        .map(({ title, author, cover_url, cover_color }) => ({ title, author, cover_url, cover_color })),
    };
  }
}

/** The reader's ratings that could make a favorite, by work. */
async function getHighRatings(client: BooksydeClient, userId: string) {
  const { data, error } = await client
    .from("reviews")
    .select("work_id, rating")
    .eq("user_id", userId)
    .gte("rating", FAVORITE_RATING)
    .order("updated_at", { ascending: false })
    .limit(ROW_LIMIT);
  if (error) throw error;
  return new Map(data.map((r) => [r.work_id, r.rating ?? 0]));
}

/**
 * The year for the home page. Through January that's the year just finished,
 * which is when readers look back on it and share it; someone with nothing in it
 * gets the new year instead. From February, the current year.
 */
export async function getHomeYearInBooks(
  client: BooksydeClient,
  options: { userId?: string | null; spines?: number } = {},
  now: Date = new Date(),
): Promise<YearInBooks> {
  const year = now.getUTCFullYear();
  if (now.getUTCMonth() === 0) {
    const last = await getYearInBooks(client, { ...options, year: year - 1, highlights: true });
    if (last.books > 0) return last;
  }
  return getYearInBooks(client, { ...options, year, highlights: true });
}

const count = new Intl.NumberFormat("en");
const plural = (n: number, word: string) => `${count.format(n)} ${word}${n === 1 ? "" : "s"}`;

/** Words to post with the picture: the numbers, the favorite, and a question that gets replies. */
export function yearCaption({ year, over, books, pages, highlights }: YearInBooks): string {
  const favorite = highlights?.favorite;
  return [
    `${over ? `I read ${plural(books, "book")} in ${year}` : `${plural(books, "book")} read so far in ${year}`}${pages ? `: ${plural(pages, "page")}` : ""}.`,
    favorite ? `My favorite was ${favorite.title}${favorite.author ? ` by ${favorite.author}` : ""}. What was yours?` : "What was the best book you read?",
    "booksyde.co",
  ].join("\n");
}

/** The talking points shown beside the shelf: label and answer. */
export function yearTalkingPoints({ highlights: h }: YearInBooks): { label: string; value: string }[] {
  if (!h) return [];
  return [
    ...(h.favorite ? [{ label: "Favorite", value: h.favorite.title }] : []),
    ...(h.longest ? [{ label: "Longest", value: `${h.longest.title} (${plural(h.longest.pages, "page")})` }] : []),
    ...(h.genre ? [{ label: "Most read", value: `${h.genre.name} (${plural(h.genre.books, "book")})` }] : []),
  ];
}
