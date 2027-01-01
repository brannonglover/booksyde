import type { YearInBooks } from "@booksyde/shared";
import { getPreviewCandidates } from "@/lib/catalog";

/** A made-up finished year from real catalogue books, with `books` of them. */
export async function sampleYear(books: number, over = true): Promise<YearInBooks> {
  const shelf = (await getPreviewCandidates()).slice(0, books);
  const genres = ["fantasy", "romance", "mystery", "literary-fiction"];
  const pages = (i: number) => 240 + ((i * 137) % 520);
  const total = Array.from({ length: books }, (_, i) => pages(i)).reduce((a, b) => a + b, 0);
  const best = shelf[0];
  return {
    year: over ? 2026 : 2027,
    over,
    scope: "mine",
    books,
    pages: total,
    spines: shelf.map((b, i) => ({ workId: b.id, title: b.title, pages: pages(i), genre: genres[i % genres.length] })),
    highlights: {
      favorite: best ? { title: best.title, author: "A. N. Author", rating: 5 } : null,
      longest: shelf[1] ? { title: shelf[1].title, pages: 912 } : null,
      genre: books > 1 ? { name: "Fantasy", books: Math.ceil(books / 2) } : null,
      // The last has no cover, to show the typeset one.
      covers: shelf.slice(0, 6).map((b, i) => ({
        title: b.title,
        author: "A. N. Author",
        cover_url: i === 5 ? null : b.cover_url,
        cover_color: b.cover_color,
      })),
    },
  };
}
