/** Booksyde's Bookshop.org affiliate id. It's public: it appears in every link. */
export const BOOKSHOP_AFFILIATE_ID = "133569";

/**
 * Where to buy a book on Bookshop.org, credited to Booksyde either way:
 * - With a confirmed ISBN (`works.bookshop_isbn`), the book's own page there.
 * - Otherwise a search for the title and author. Don't pass any other ISBN we
 *   hold: it's often an edition Bookshop doesn't carry (a 404 page) or a
 *   translation, and they block checking from a server.
 */
export function bookshopUrl({ title, author, isbn }: { title: string; author?: string | null; isbn?: string | null }) {
  if (isbn) return `https://bookshop.org/a/${BOOKSHOP_AFFILIATE_ID}/${isbn}`;
  const params = new URLSearchParams({
    keywords: [title, author].filter(Boolean).join(" "),
    affiliate: BOOKSHOP_AFFILIATE_ID,
  });
  return `https://bookshop.org/search?${params}`;
}
