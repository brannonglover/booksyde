import type { BooksydeClient } from "../client";
import { AUTHOR_SOCIALS } from "../schemas/author";
import { comingLabel } from "../utils/release";
import type { NewsItem } from "./news";
import { cleanDescription } from "./open-library";

/*
 * Authors: their page (bio, books, news) and following them. A follow is
 * private to the reader; everyone sees only how many readers follow.
 */

/** The public address of a file in the author-media bucket. */
export function authorMediaUrl(client: BooksydeClient, path: string) {
  return client.storage.from("author-media").getPublicUrl(path).data.publicUrl;
}

/** Whether a picture is an author's own upload: already small, so it needs no resizing. */
export const isAuthorMedia = (url: string) => url.includes("/storage/v1/object/public/author-media/");

/**
 * An author as shown beside their book or in a list: their own photo and
 * words where they've claimed their page, else the catalogue's.
 */
export function withOwnProfile<
  A extends { photo_url: string | null; bio?: string | null; author_profiles: { photo_path: string | null; bio?: string | null } | null },
>(client: BooksydeClient, { author_profiles: own, ...author }: A) {
  return {
    ...author,
    photo_url: own?.photo_path ? authorMediaUrl(client, own.photo_path) : author.photo_url,
    bio: own?.bio ?? (author.bio ? cleanDescription(author.bio) : null),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where an author's page lives: their readable address once verified, else by id. Both always open it, as does any address it had before. */
export function authorPath(author: { id: string; slug?: string | null; is_verified?: boolean }) {
  return `/authors/${author.is_verified && author.slug ? author.slug : author.id}`;
}

/**
 * An author, by id or by their page's address, and the books they wrote that
 * we hold, most-shelved first. Null if there's no such author.
 *
 * A verified author's own photo and biography stand in for the catalogue's;
 * `own` is everything they've added (null when nobody has claimed the page).
 *
 * An address from before two records of theirs were merged finds the one we kept.
 */
export async function getAuthor(client: BooksydeClient, idOrSlug: string) {
  const author = await getAuthorAt(client, idOrSlug);
  if (author) return author;
  const { data: moved, error } = await client.from("author_redirects").select("author_id").eq("address", idOrSlug.toLowerCase()).maybeSingle();
  if (error) throw error;
  return moved ? getAuthorAt(client, moved.author_id) : null;
}

async function getAuthorAt(client: BooksydeClient, idOrSlug: string) {
  const { data, error } = await client
    .from("authors")
    .select(
      `id, name, bio, photo_url, photo_credit, photo_credit_url, birth_date, death_date, followers_count, is_verified, is_founding, slug,
       author_profiles ( bio, photo_path, banner_path, website_url, newsletter_url, socials, featured_work_id ),
       work_contributors ( role, works ( id, title, first_published_year, cover_url, cover_color, avg_rating, ratings_count, shelved_count, release_date, release_confirmed ) )`,
    )
    .eq(UUID.test(idOrSlug) ? "id" : "slug", idOrSlug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { work_contributors, author_profiles: page, ...author } = data;
  const seen = new Set<string>();
  const books = (work_contributors ?? [])
    .filter((c) => c.role === "author" && c.works)
    // `coming` is set while a book isn't out yet, and says when it will be.
    .map((c) => ({ ...c.works!, coming: comingLabel(c.works!) }))
    // One row per book, even if the catalogue files them twice (say, author and editor).
    .filter((w) => !seen.has(w.id) && Boolean(seen.add(w.id)))
    .sort(
      (a, b) =>
        b.shelved_count - a.shelved_count ||
        (b.first_published_year ?? 0) - (a.first_published_year ?? 0) ||
        a.title.localeCompare(b.title),
    );
  const links = (page?.socials ?? {}) as Record<string, string | undefined>;
  const own = page && {
    bio: page.bio,
    photo_url: page.photo_path ? authorMediaUrl(client, page.photo_path) : null,
    banner_url: page.banner_path ? authorMediaUrl(client, page.banner_path) : null,
    website_url: page.website_url,
    newsletter_url: page.newsletter_url,
    featured_work_id: page.featured_work_id,
    socials: AUTHOR_SOCIALS.flatMap(({ key, label }) => (links[key] ? [{ key, label, url: links[key] }] : [])),
  };
  return {
    ...author,
    // Bios saved before the importer dropped stray HTML can still hold some (an Open Library "(<a>Source</a>)" credit).
    bio: own?.bio ?? (author.bio ? cleanDescription(author.bio) : null),
    photo_url: own?.photo_url ?? author.photo_url,
    // The credit is for the catalogue's photo, not theirs.
    photo_credit: own?.photo_url ? null : author.photo_credit,
    photo_credit_url: own?.photo_url ? null : author.photo_credit_url,
    own,
    featured: books.find((b) => b.id === own?.featured_work_id) ?? null,
    books,
    /** The ones still to come, soonest first. */
    upcoming: books.filter((b) => b.coming).sort((a, b) => a.release_date!.localeCompare(b.release_date!)),
  };
}

export type AuthorPage = NonNullable<Awaited<ReturnType<typeof getAuthor>>>;
export type AuthorBook = AuthorPage["books"][number];

/** The author's current stories (releases, headlines, prizes, adaptations), newest first. Empty if they can't be read. */
export async function getAuthorNews(client: BooksydeClient, authorId: string, limit = 6): Promise<NewsItem[]> {
  const { data, error } = await client.rpc("author_news", { target: authorId, max_results: limit });
  if (error) {
    console.warn("Author news unavailable", error.message);
    return [];
  }
  // On the author's own page, saying the reader follows them would be saying nothing.
  return (data ?? []).map((n) => ({ ...n, followed: false, announcement_id: null }));
}

/** Whether the signed-in reader follows this author; null when signed out. */
export async function getAuthorFollowState(client: BooksydeClient, authorId: string): Promise<boolean | null> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await client
    .from("author_follows")
    .select("author_id")
    .match({ user_id: auth.user.id, author_id: authorId })
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** How many readers follow this author, fresh from the database (pages may cache the author). */
export async function getAuthorFollowersCount(client: BooksydeClient, authorId: string) {
  const { data, error } = await client.from("authors").select("followers_count").eq("id", authorId).maybeSingle();
  if (error) throw error;
  return data?.followers_count ?? 0;
}

/** Follow an author, to hear about their new books and news. Following twice is harmless. */
export async function followAuthor(client: BooksydeClient, authorId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client
    .from("author_follows")
    .upsert({ user_id: auth.user.id, author_id: authorId }, { onConflict: "user_id,author_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function unfollowAuthor(client: BooksydeClient, authorId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client.from("author_follows").delete().match({ user_id: auth.user.id, author_id: authorId });
  if (error) throw error;
}
