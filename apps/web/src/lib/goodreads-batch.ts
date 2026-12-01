import "server-only";

import type { BooksydeClient, GoodreadsBook, GoodreadsRowOutcome } from "@booksyde/shared";
import type { Json } from "@booksyde/types";
import { revalidateTag } from "next/cache";
import { AnalyticsEvent } from "./analytics";
import { captureServerEvent } from "./analytics-server";
import { heldByIsbn, type MatchedVia, resolveGoodreadsBook } from "./goodreads-import";

/*
 * One batch of a Goodreads import: match each row to a catalogue work (adding
 * books we don't hold yet) and shelve the matches for the reader. The website
 * calls it from a server action, the app through /api/import/goodreads.
 */

export type RowOutcome = GoodreadsRowOutcome;
export type BatchRows = { outcome: RowOutcome; workId: string | null }[];

/** Run async work over items, a few at a time (Open Library allows us about three requests a second). */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const noon = (date: string | null) => (date ? `${date}T12:00:00Z` : undefined);

/**
 * `supabase` must be signed in as the reader (`userId`): shelving goes through
 * import_reading_history, which files everything under the caller.
 */
export async function importGoodreadsRows(
  supabase: BooksydeClient,
  userId: string,
  { books, includeReviews, platform }: { books: GoodreadsBook[]; includeReviews: boolean; platform: "web" | "app" },
): Promise<{ ok: true; rows: BatchRows } | { ok: false; error: "failed" }> {
  // One query for every ISBN in the batch we already hold; most rows of a big library end there.
  const heldIsbns = await heldByIsbn(books.flatMap((b) => (b.isbn13 ? [b.isbn13] : []))).catch(() => new Map<string, string>());
  const vias: (MatchedVia | null)[] = books.map(() => null);

  // Books already in the catalogue take a database query or two; new ones a few seconds of Open Library and
  // cover checks each, mostly spent waiting, so several run at once. One that fails (Open Library busy) gets a second try.
  const workIds = await mapLimit(books, 6, async (book, i) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt) await new Promise((r) => setTimeout(r, 2000));
        const { workId, via } = await resolveGoodreadsBook(book, { heldIsbns });
        vias[i] = via;
        return workId;
      } catch (e) {
        if (attempt) console.error("Goodreads match failed", book.title, e);
      }
    }
    return undefined;
  });

  const matched = books.flatMap((book, i) => {
    const workId = workIds[i];
    if (!workId) return [];
    const item = {
      work_id: workId,
      status: book.status,
      finished_at: noon(book.finishedOn),
      added_at: noon(book.addedOn),
      shelves: book.shelves,
      ...(includeReviews && (book.rating || book.review)
        ? { rating: book.rating ?? undefined, review: book.review ?? undefined, has_spoilers: book.hasSpoilers }
        : {}),
    };
    return [{ index: i, item }];
  });

  const rows: BatchRows = workIds.map((id) => ({
    outcome: id === undefined ? "error" : "not_found",
    workId: id ?? null,
  }));

  if (matched.length) {
    const { data, error } = await supabase.rpc("import_reading_history", {
      p_items: matched.map((m) => m.item) as unknown as Json,
    });
    if (error) {
      console.error("Goodreads import failed", error);
      return { ok: false, error: "failed" } as const;
    }
    data.forEach((row, n) => {
      rows[matched[n].index] = { outcome: row.outcome as RowOutcome, workId: row.work_id };
    });
  }

  // New books in the catalogue, and new ratings on book pages.
  revalidateTag("catalog-search", "max");
  revalidateTag("catalog-drawers", "max");
  revalidateTag("nightstand", "max");
  for (const m of matched) if (m.item.rating || m.item.review) revalidateTag(`work:${m.item.work_id}`, "max");

  const count = (outcome: RowOutcome) => rows.filter((r) => r.outcome === outcome).length;
  captureServerEvent(userId, AnalyticsEvent.GoodreadsBatchImported, {
    books: books.length,
    added: count("added"),
    updated: count("updated"),
    unchanged: count("unchanged"),
    not_found: count("not_found"),
    errors: count("error"),
    // Where the matches came from: our catalogue, Open Library, or Google Books.
    held: vias.filter((v) => v === "held_isbn" || v === "held_title").length,
    from_open_library: vias.filter((v) => v === "ol_isbn" || v === "ol_title").length,
    from_google: vias.filter((v) => v === "google").length,
    include_reviews: includeReviews,
    platform,
  });

  return { ok: true, rows } as const;
}
