/*
 * Which books' "Buy it on Bookshop.org" link opens the book's own page there.
 * The rest open a search. Bookshop blocks checking from a script, so you look
 * the book up there and give this the address of the edition you'd sell.
 *
 *   npm run bookshop                                  # most-shelved books still without one, with links to look them up
 *   npm run bookshop -- --limit=50                    # ... more of them
 *   npm run bookshop -- --confirmed                   # the ones set, with their links, to check now and then
 *   npm run bookshop -- --book=<id> --isbn='<address or ISBN>'   # set one (keep the quotes)
 *   npm run bookshop -- --book=<id> --clear           # back to a search
 *
 * <id> is the last part of the book's address on Booksyde. Changes are live at
 * once in the app, and on the website within a few hours, as its copy refreshes.
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from apps/web/.env.local.
 */
import { bookshopUrl, createBooksydeClient, isbn10To13, isValidIsbn13, normalizeIsbn } from "@booksyde/shared";

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const unknown = args.find((a) => !/^--(book|isbn|limit)=.+$|^--(clear|confirmed)$/.test(a));
if (unknown) throw new Error(`Don't know ${unknown}. See the top of apps/web/scripts/bookshop-links.mts.`);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (apps/web/.env.local).");
const db = createBooksydeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** The ISBN-13 in a Bookshop page's address (`?ean=…`, or the end of an `/a/…` link), or typed on its own. */
function readIsbn(raw: string) {
  let text = raw.trim();
  if (/^https?:/i.test(text)) {
    const page = new URL(text);
    if (!/(^|\.)bookshop\.org$/.test(page.hostname)) throw new Error("That isn't a bookshop.org address.");
    text = page.searchParams.get("ean") ?? page.pathname.match(/\/a\/\d+\/([\dXx-]+)\/?$/)?.[1] ?? "";
    if (!text) throw new Error("No ISBN in that address. Use the EAN/UPC under Product Details on the page.");
  }
  const isbn = isValidIsbn13(text) ? normalizeIsbn(text) : isbn10To13(text);
  if (!isbn || !/^97[89]/.test(isbn)) throw new Error(`"${raw}" isn't a valid ISBN.`);
  return isbn;
}

async function set(id: string, isbn: string | null) {
  const { data, error } = await db.from("works").update({ bookshop_isbn: isbn }).eq("id", id).select("title").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`No book ${id}.`);
  console.log(isbn ? `${data.title} now opens ${bookshopUrl({ title: data.title, isbn })}` : `${data.title} is back to a search.`);
}

async function list(confirmed: boolean, limit: number) {
  const books = db
    .from("works")
    .select("id, title, shelved_count, bookshop_isbn, work_contributors ( position, role, authors ( name ) )")
    .order("shelved_count", { ascending: false })
    .limit(limit);
  const { data, error } = await (confirmed ? books.not("bookshop_isbn", "is", null) : books.is("bookshop_isbn", null));
  if (error) throw error;
  for (const book of data) {
    const author = [...book.work_contributors].filter((c) => c.role === "author").sort((a, b) => a.position - b.position)[0]?.authors?.name;
    console.log(`${book.title}${author ? ` by ${author}` : ""}  (${book.shelved_count} shelved)`);
    console.log(`  --book=${book.id}\n  ${bookshopUrl({ title: book.title, author, isbn: book.bookshop_isbn })}`);
  }
  if (!data.length) console.log(confirmed ? "None confirmed yet." : "Every book is confirmed.");
}

const book = option("book");
const isbn = option("isbn");
const clear = args.includes("--clear");
if (book) {
  if (Boolean(isbn) === clear) throw new Error("With --book, give either --isbn='…' or --clear.");
  await set(book, isbn ? readIsbn(isbn) : null);
} else if (isbn || clear) {
  throw new Error("Say which book, with --book=<id>.");
} else {
  const limit = Number(option("limit") ?? 20);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit needs a whole number.");
  await list(args.includes("--confirmed"), limit);
}
