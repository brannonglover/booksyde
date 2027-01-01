import type { Database } from "@booksyde/types";
import type { BooksydeClient } from "../client";
import type { BookCorrection, BookLink, NewBook } from "../schemas/author-book";
import { withOwnProfile } from "./authors";

/*
 * Authors' books, and the authors a reader follows. As in author-studio.ts,
 * the database decides what each reader may do.
 */

export type BookRequestStatus = Database["public"]["Enums"]["catalog_request_status"];

/** Where the author says to buy one of their books. */
export async function getBookLinks(client: BooksydeClient, authorId: string, workId: string): Promise<BookLink[]> {
  const { data, error } = await client.from("author_book_links").select("links").match({ author_id: authorId, work_id: workId }).maybeSingle();
  if (error) throw error;
  return (data?.links ?? []) as BookLink[];
}

export async function setBookLinks(client: BooksydeClient, authorId: string, workId: string, links: BookLink[]) {
  const { error } = await client.from("author_book_links").upsert({ author_id: authorId, work_id: workId, links }, { onConflict: "author_id,work_id" });
  if (error) throw error;
}

/** Every author's links for a book, for its page: only from authors credited on it. */
export function linksFromAuthors(book: {
  author_book_links: { author_id: string; links: unknown }[];
  work_contributors: { role: string; authors: { id: string; name: string } | null }[];
}): (BookLink & { author: string })[] {
  return book.author_book_links.flatMap((row) => {
    const author = book.work_contributors.find((c) => c.role === "author" && c.authors?.id === row.author_id)?.authors;
    return author ? (row.links as BookLink[]).map((l) => ({ ...l, author: author.name })) : [];
  });
}

const REQUEST = "id, kind, status, work_id, title, reviewer_message, created_at, decided_at, works ( id, title )";

/** What the signed-in author has asked us to add or correct for this author, newest first. */
export async function getMyBookRequests(client: BooksydeClient, authorId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("catalog_requests")
    .select(REQUEST)
    // Librarians can see everyone's.
    .match({ author_id: authorId, user_id: auth.user.id })
    .neq("status", "withdrawn")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export type MyBookRequest = Awaited<ReturnType<typeof getMyBookRequests>>[number];

/** Why the database refused a request, in words. */
export const BOOK_REQUEST_ERRORS: Record<string, string> = {
  too_many_requests: "You have 20 requests waiting already. We’ll get to those first.",
  already_asked: "You’ve already asked about this one. Withdraw that request to send a new one.",
};

/** Asks for a book to be added (no workId) or corrected. Returns the request's id; throws one of BOOK_REQUEST_ERRORS' keys when refused. */
export async function requestBook(
  client: BooksydeClient,
  authorId: string,
  workId: string | null,
  input: NewBook | BookCorrection,
  coverPath: string | null,
) {
  const { data, error } = await client
    .from("catalog_requests")
    .insert({ ...input, kind: workId ? "correction" : "new_book", author_id: authorId, work_id: workId, cover_path: coverPath })
    .select("id")
    .single();
  if (error) throw new Error(error.code === "23505" ? "already_asked" : error.message);
  return data.id;
}

export async function withdrawBookRequest(client: BooksydeClient, id: string) {
  const { error } = await client.from("catalog_requests").update({ status: "withdrawn" }).eq("id", id);
  if (error) throw error;
}

/** Puts a cover in the author's folder, to send with a request. Returns its path. */
export async function uploadRequestCover(client: BooksydeClient, authorId: string, cover: Blob) {
  // Hard to guess: a cover may be under wraps until it's announced.
  const path = `${authorId}/cover-${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from("author-media").upload(path, cover, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

/** The authors the signed-in reader follows, by name. Empty when signed out. */
export async function getFollowedAuthors(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("author_follows")
    .select("created_at, authors ( id, name, slug, is_verified, photo_url, author_profiles ( photo_path ) )")
    .eq("user_id", auth.user.id)
    .limit(1000);
  if (error) throw error;
  return (data ?? []).map((f) => withOwnProfile(client, f.authors)).sort((a, b) => a.name.localeCompare(b.name));
}

export type FollowedAuthor = Awaited<ReturnType<typeof getFollowedAuthors>>[number];

/** Books still to come from the authors the signed-in reader follows, soonest first. */
export async function getFollowedUpcoming(client: BooksydeClient, limit = 24) {
  const { data, error } = await client.rpc("followed_upcoming", { max_results: limit });
  if (error) throw error;
  return data ?? [];
}

/** Adds one to today's count of visits to an author's page. Nothing about who; never worth an error. */
export async function countAuthorView(client: BooksydeClient, authorId: string) {
  await client.rpc("count_author_view", { p_author: authorId }).then(undefined, () => {});
}

/** The same for taps on a book's shop links. */
export async function countBuyClick(client: BooksydeClient, workId: string) {
  await client.rpc("count_buy_click", { p_work: workId }).then(undefined, () => {});
}
