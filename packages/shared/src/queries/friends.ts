import type { ReadingStatus } from "@booksyde/types";
import type { BooksydeClient } from "../client";
import { formatRating } from "../utils/format";

/** One line of "What your friends are reading": where a reader you follow stands with one book. */
export type FriendRead = {
  /** The reader and the book together: each pair shows once. */
  key: string;
  reader: { id: string; username: string; display_name: string | null; avatar_url: string | null; theme_color: string | null };
  work: { id: string; title: string; cover_url: string | null; cover_color: string | null };
  author: string | null;
  /** The shelf the book is on now, or null if they've taken it off (their stars can outlast the shelf). */
  status: ReadingStatus | null;
  rating: number | null;
  /** They wrote something, not just stars. */
  reviewed: boolean;
  /** When they last did something with the book. */
  at: string;
};

export type FriendsReading = {
  reads: FriendRead[];
  /** Whether they follow anyone at all, for what to say when `reads` is empty. */
  followsAnyone: boolean;
  /** Readers they might like to follow, looked up only when `reads` is empty. */
  suggestions: ReaderSuggestion[];
  /** Whether there's an open club they could join, looked up only when `reads` is empty. */
  hasOpenClubs: boolean;
};

/** A public reader whose shelves overlap with yours. */
export type ReaderSuggestion = {
  reader: FriendRead["reader"];
  /** Books on both your shelves. */
  books: number;
  /** One of those books, or (with none in common) an author you both read. */
  example: string;
};

/** Older than this isn't what someone "is reading". */
const FRESH_DAYS = 90;
/** One keen friend filling a shelf shouldn't crowd out everyone else, unless there's nobody else to show. */
const PER_READER = 2;

/**
 * The latest books from the readers the signed-in reader follows, newest first;
 * null when signed out. Built from the activity log, but what each line says
 * comes from where the book stands now: a book since taken off the shelf or
 * given up on is left out, and changed stars show as they are.
 */
export async function getFriendsReading(client: BooksydeClient, limit = 6): Promise<FriendsReading | null> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const me = auth.user.id;

  const since = new Date(Date.now() - FRESH_DAYS * 86_400_000).toISOString();
  // For the invitation, which still works without them.
  const waysToFind = async () => {
    const [suggestions, hasOpenClubs] = await Promise.all([
      getReaderSuggestions(client, me).catch(() => []),
      hasClubToJoin(client, me).catch(() => false),
    ]);
    return { suggestions, hasOpenClubs };
  };
  const { data: rows, error } = await client
    .from("activities")
    .select(
      `created_at, actor_id, work_id,
       actor:profiles!activities_actor_id_fkey!inner (
         id, username, display_name, avatar_url, theme_color,
         follows!follows_following_id_fkey!inner ( follower_id )
       ),
       works!inner ( id, title, cover_url, cover_color, work_contributors ( role, position, authors ( name ) ) )`,
    )
    .eq("actor.follows.follower_id", me)
    .eq("actor.follows.status", "accepted")
    .in("verb", ["shelved", "started", "finished", "rated", "reviewed"])
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  // Starting, finishing and rating the same book is one line, at its latest moment.
  const latest = new Map<string, NonNullable<typeof rows>[number]>();
  for (const row of rows ?? []) {
    const key = `${row.actor_id}:${row.work_id}`;
    if (!latest.has(key)) latest.set(key, row);
  }
  const candidates = [...latest].slice(0, Math.max(30, limit));

  if (candidates.length === 0) {
    const { count, error: followError } = await client
      .from("follows")
      .select("following_id", { count: "exact", head: true })
      .match({ follower_id: me, status: "accepted" });
    if (followError) throw followError;
    return { reads: [], followsAnyone: (count ?? 0) > 0, ...(await waysToFind()) };
  }

  const readerIds = [...new Set(candidates.map(([, r]) => r.actor_id))];
  const workIds = [...new Set(candidates.map(([, r]) => r.works.id))];
  const [shelved, reviews] = await Promise.all([
    client.from("user_books").select("user_id, work_id, status").in("user_id", readerIds).in("work_id", workIds),
    client.from("reviews").select("user_id, work_id, rating, body").in("user_id", readerIds).in("work_id", workIds),
  ]);
  if (shelved.error) throw shelved.error;
  if (reviews.error) throw reviews.error;
  const statusOf = new Map((shelved.data ?? []).map((b) => [`${b.user_id}:${b.work_id}`, b.status]));
  const reviewOf = new Map((reviews.data ?? []).map((r) => [`${r.user_id}:${r.work_id}`, r]));

  const reads = candidates.flatMap(([key, row]): FriendRead[] => {
    const status = statusOf.get(key) ?? null;
    const review = reviewOf.get(key);
    const rating = review?.rating ?? null;
    const reviewed = Boolean(review?.body?.trim());
    if ((status === null || status === "did_not_finish") && rating === null && !reviewed) return [];
    const { id, username, display_name, avatar_url, theme_color } = row.actor;
    const { work_contributors, ...work } = row.works;
    const author =
      work_contributors
        .filter((c) => c.role === "author" && c.authors)
        .sort((a, b) => a.position - b.position)[0]?.authors?.name ?? null;
    return [{ key, reader: { id, username, display_name, avatar_url, theme_color }, work, author, status, rating, reviewed, at: row.created_at }];
  });
  const ways = reads.length ? { suggestions: [], hasOpenClubs: false } : await waysToFind();
  return { reads: shareOut(reads, limit), followsAnyone: true, ...ways };
}

/** Whether the Clubs page has an open club to offer `me`: a public one they aren't in yet. */
async function hasClubToJoin(client: BooksydeClient, me: string) {
  const { data, error } = await client
    .from("clubs")
    .select("id, club_members ( user_id )")
    .eq("is_private", false)
    .eq("club_members.user_id", me)
    .is("club_members", null)
    .limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

/** Authors looked up when books alone don't find enough readers (their ids go in the URL, so not too many). */
const MAX_AUTHORS = 80;

/**
 * Public readers with shelves like `me`'s, whom they don't follow yet (or
 * haven't asked to): most books in common first, then most authors in common.
 * Books given up on don't count, on either side.
 */
async function getReaderSuggestions(client: BooksydeClient, me: string, limit = 3): Promise<ReaderSuggestion[]> {
  const [follows, sameBooks] = await Promise.all([
    client.from("follows").select("following_id").eq("follower_id", me),
    client
      .from("user_books")
      .select(
        `user_id, work_id,
         reader:profiles!inner ( id, username, display_name, avatar_url, theme_color ),
         works!inner ( title, mine:user_books!inner ( user_id ) )`,
      )
      .eq("works.mine.user_id", me)
      .neq("works.mine.status", "did_not_finish")
      .neq("user_id", me)
      .neq("status", "did_not_finish")
      .eq("reader.is_private", false)
      // The API returns 1,000 rows at most; keep the readers who've been here lately.
      .order("updated_at", { ascending: false }),
  ]);
  if (follows.error) throw follows.error;
  if (sameBooks.error) throw sameBooks.error;
  const skip = new Set((follows.data ?? []).map((f) => f.following_id));

  const byBooks = new Map<string, ReaderSuggestion>();
  for (const { reader, works } of sameBooks.data ?? []) {
    if (skip.has(reader.id)) continue;
    const found = byBooks.get(reader.id);
    if (found) found.books++;
    else byBooks.set(reader.id, { reader, books: 1, example: works.title });
  }
  const picks = [...byBooks.values()].sort((a, b) => b.books - a.books).slice(0, limit);
  if (picks.length === limit) return picks;

  const { data: shelf, error: shelfError } = await client
    .from("user_books")
    .select("works!inner ( work_contributors!inner ( author_id, authors ( name ) ) )")
    .eq("user_id", me)
    .neq("status", "did_not_finish")
    .eq("works.work_contributors.role", "author");
  if (shelfError) throw shelfError;
  const authors = new Map<string, { name: string; mine: number }>();
  for (const { works } of shelf ?? []) {
    for (const c of works.work_contributors) {
      if (c.authors) authors.set(c.author_id, { name: c.authors.name, mine: (authors.get(c.author_id)?.mine ?? 0) + 1 });
    }
  }
  const favourites = [...authors].sort(([, a], [, b]) => b.mine - a.mine).slice(0, MAX_AUTHORS);
  if (favourites.length === 0) return picks;

  const { data: sameAuthors, error } = await client
    .from("user_books")
    .select(
      `reader:profiles!inner ( id, username, display_name, avatar_url, theme_color ),
       works!inner ( work_contributors!inner ( author_id ) )`,
    )
    .in(
      "works.work_contributors.author_id",
      favourites.map(([id]) => id),
    )
    .eq("works.work_contributors.role", "author")
    .neq("user_id", me)
    .neq("status", "did_not_finish")
    .eq("reader.is_private", false)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const byAuthors = new Map<string, { reader: ReaderSuggestion["reader"]; shared: Set<string> }>();
  for (const { reader, works } of sameAuthors ?? []) {
    if (skip.has(reader.id) || byBooks.has(reader.id)) continue;
    const found = byAuthors.get(reader.id) ?? { reader, shared: new Set<string>() };
    for (const c of works.work_contributors) found.shared.add(c.author_id);
    byAuthors.set(reader.id, found);
  }
  const more = [...byAuthors.values()]
    .sort((a, b) => b.shared.size - a.shared.size)
    .slice(0, limit - picks.length)
    .map(({ reader, shared }) => ({
      reader,
      books: 0,
      // The shared author `me` reads most.
      example: favourites.find(([id]) => shared.has(id))?.[1].name ?? "",
    }));
  return [...picks, ...more];
}

/** Why a reader is suggested: "12 books in common, like Hexed", "Also shelved Hexed", "Also reads Emily McIntire". */
export function describeSuggestion({ books, example }: Pick<ReaderSuggestion, "books" | "example">) {
  if (books > 1) return `${books} books in common, like ${example}`;
  return books === 1 ? `Also shelved ${example}` : `Also reads ${example}`;
}

/** The first `limit` lines, holding each reader to PER_READER unless that would leave gaps; still newest first. */
function shareOut(reads: FriendRead[], limit: number) {
  const perReader = new Map<string, number>();
  const first: FriendRead[] = [];
  const rest: FriendRead[] = [];
  for (const read of reads) {
    const n = perReader.get(read.reader.id) ?? 0;
    perReader.set(read.reader.id, n + 1);
    (n < PER_READER ? first : rest).push(read);
  }
  const shown = new Set([...first, ...rest].slice(0, limit));
  return reads.filter((r) => shown.has(r));
}

/** What to call a reader. */
export function friendName(reader: FriendRead["reader"]) {
  return reader.display_name?.trim() || reader.username;
}

/** What comes between the reader's name and the book: "is reading", "finished", "gave 4.5 stars to". */
export function describeFriendRead({ status, rating, reviewed }: Pick<FriendRead, "status" | "rating" | "reviewed">) {
  if (status === "reading") return "is reading";
  if (status === "want_to_read") return "wants to read";
  if (status === "read") return reviewed ? "finished and reviewed" : "finished";
  if (rating !== null) return `gave ${formatRating(rating).replace(/\.0$/, "")} ${rating === 1 ? "star" : "stars"} to`;
  return "reviewed";
}

/** "Today", "Yesterday", "5 days ago", "3 weeks ago". */
export function friendReadWhen(at: string, now: Date) {
  const days = Math.floor((now.getTime() - new Date(at).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(days / 7)} weeks ago`;
}

/** The invitation shown when there's nothing from friends yet. */
export function findReadersCopy(followsAnyone: boolean) {
  return followsAnyone
    ? { title: "All quiet for now", body: "The readers you follow haven’t shelved anything lately. Look for a few more to follow." }
    : { title: "Find readers to follow", body: "Follow someone and the books they start, finish and rate will show up here." };
}
