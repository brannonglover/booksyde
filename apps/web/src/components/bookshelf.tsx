import { formatRating } from "@booksyde/shared";
import Link from "next/link";
import { BookCover } from "@/components/book-cover";
import { ShelfBook as ShelfMenuBook } from "@/components/shelf-book";

export type ShelfBook = {
  id: string;
  title: string;
  cover_url: string | null;
  cover_color: string | null;
  avg_rating: number | string | null;
  ratings_count?: number | null;
  /** Said in place of a rating, e.g. when it comes out. */
  note?: string | null;
};

/** Covers standing on wooden planks (three to a plank on phones, six on wider screens), each title right under its book. */
export function Bookshelf({ books }: { books: ShelfBook[] }) {
  return (
    // No column gap: each slot carries its own stretch of plank, so a row of slots makes one unbroken shelf.
    <div className="grid grid-cols-3 gap-y-10 sm:grid-cols-6">
      {books.map((w, i) => (
        <div key={w.id} className="flex flex-col">
          <ShelfMenuBook
            workId={w.id}
            title={w.title}
            className={`mx-2 transition duration-300 hover:-translate-y-2 sm:mx-3 ${i % 3 === 1 ? "sm:-rotate-2" : i % 3 === 2 ? "sm:rotate-1" : ""}`}
          >
            <BookCover
              title={w.title}
              author=""
              src={w.cover_url}
              color={w.cover_color}
              sizes="(min-width: 640px) 160px, 30vw"
            />
          </ShelfMenuBook>
          <div aria-hidden className="h-3 bg-[#8A6A4A] shadow-[0_8px_14px_-6px_rgba(31,27,22,0.6)] dark:bg-[#6E543B]" />
          <Link href={`/books/${w.id}`} className="mt-4 px-2 text-center hover:text-accent">
            <span className="block font-display text-lg leading-tight">{w.title}</span>
            {w.note ? (
              <span className="text-xs text-muted">{w.note}</span>
            ) : w.ratings_count === 0 ? null : (
              <span className="text-xs text-muted">★ {formatRating(Number(w.avg_rating))}</span>
            )}
          </Link>
        </div>
      ))}
    </div>
  );
}
