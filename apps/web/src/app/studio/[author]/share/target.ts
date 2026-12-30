import "server-only";

import { requireAuthor } from "@/lib/author-access";

const pick = (v: string | string[] | null | undefined) => (typeof v === "string" ? v : null);

/** What's being shared: the author's page, or with ?book= one of their books. Anyone who doesn't manage them gets a 404. */
export async function shareTarget(authorId: string, bookId: string | string[] | null | undefined) {
  const access = await requireAuthor(authorId, "/share");
  return { ...access, book: access.author.books.find((b) => b.id === pick(bookId)) ?? null };
}
