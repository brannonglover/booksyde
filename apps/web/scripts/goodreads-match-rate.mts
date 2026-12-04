/*
 * How many rows of a Goodreads export the import would match, without adding
 * anything to the catalogue or anyone's shelves: Open Library and Google
 * Books finds are counted, not imported. For checking matching changes.
 *
 *   npm run goodreads:match-rate                          # the sample export (scripts/fixtures)
 *   npm run goodreads:match-rate -- path/to/export.csv    # another export
 *   npm run goodreads:match-rate -- --misses              # also list the rows it can't match
 *   npm run goodreads:match-rate -- --time-imports        # also fetch what an import would (Open Library details,
 *                                                         # cover checks) for a realistic time; still writes nothing
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL, the Supabase keys and GOOGLE_BOOKS_API_KEY from apps/web/.env.local.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getOpenLibraryBook, GOODREADS_BATCH_SIZE, type GoogleBooksMatch, parseGoodreadsExport } from "@booksyde/shared";
import { pickCover } from "../src/lib/covers";
import { heldByIsbn, type MatchedVia, resolveGoodreadsBook } from "../src/lib/goodreads-import";
import { userAgent } from "../src/lib/open-library-import";

const file = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? join(dirname(fileURLToPath(import.meta.url)), "fixtures/goodreads-sample.csv");
const books = parseGoodreadsExport(readFileSync(file, "utf8"));
const timeImports = process.argv.includes("--time-imports");
const dryRun = {
  importOpenLibrary: async (olid: string) => {
    if (timeImports) {
      const book = await getOpenLibraryBook(olid, userAgent);
      if (book) await pickCover({ isbns: [book.isbn13], editions: book.editions, init: userAgent });
    }
    return `ol:${olid}`;
  },
  importGoogle: async (v: GoogleBooksMatch) => {
    if (timeImports) await pickCover({ isbns: v.isbns.slice(0, 2), init: userAgent });
    return `google:${v.id}`;
  },
};

const outcomes: (MatchedVia | "not_found" | "error")[] = [];
const started = Date.now();
for (let start = 0; start < books.length; start += GOODREADS_BATCH_SIZE) {
  const batch = books.slice(start, start + GOODREADS_BATCH_SIZE);
  const heldIsbns = await heldByIsbn(batch.flatMap((b) => (b.isbn13 ? [b.isbn13] : [])));
  // The same concurrency as the import action.
  let next = 0;
  const results = new Array<(typeof outcomes)[number]>(batch.length);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < batch.length) {
        const i = next++;
        results[i] = await resolveGoodreadsBook(batch[i], { ...dryRun, heldIsbns })
          .then((r) => r.via ?? "not_found")
          .catch((e) => (console.error(batch[i].title, String(e)), "error" as const));
      }
    }),
  );
  outcomes.push(...results);
  process.stdout.write(`\r${outcomes.length} / ${books.length}`);
}
const seconds = (Date.now() - started) / 1000;

const counts = new Map<string, number>();
for (const o of outcomes) counts.set(o, (counts.get(o) ?? 0) + 1);
const tally = [...counts];
const matched = outcomes.filter((o) => o !== "not_found" && o !== "error").length;
console.log(`\n\n${file}`);
for (const [k, n] of tally.sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(10)} ${String(n).padStart(5)}`);
console.log(`\nMatched ${matched} of ${books.length} (${((matched / books.length) * 100).toFixed(1)}%) in ${seconds.toFixed(0)}s${timeImports ? "" : " (lookups only; imports not timed)"}`);
if (process.argv.includes("--misses")) {
  console.log("\nNot matched:");
  books.forEach((b, i) => outcomes[i] === "not_found" || outcomes[i] === "error" ? console.log(`  ${outcomes[i]}\t${b.isbn13 ?? "-"}\t${b.title} — ${b.author}`) : null);
}
