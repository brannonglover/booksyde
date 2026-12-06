/*
 * Fills in portraits, bios and dates for every author in the catalogue
 * without a photo, from Open Library (the same lookup new imports use), and
 * where it has no photo, a freely licensed one from Wikimedia Commons with
 * its credit (see src/lib/author-portrait.ts). Only empty fields are written;
 * anything already set is left alone. The daily author job does the same,
 * but only for authors on readers' shelves, forty a day.
 *
 *   npm run authors:backfill                    # dry run: prints what would change
 *   npm run authors:backfill -- --apply         # writes the changes
 *   npm run authors:backfill -- --limit=20      # only the first 20 authors without a photo
 *   npm run authors:backfill -- --from=<id>     # carry on after that author id (ids are printed as it goes)
 *   npm run authors:backfill -- --no-commons    # Open Library only
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from apps/web/.env.local.
 */
import { createBooksydeClient, getOpenLibraryAuthor } from "@booksyde/shared";
import { findAuthorPortrait } from "../src/lib/author-portrait";

const apply = process.argv.includes("--apply");
const commons = !process.argv.includes("--no-commons");
const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1]) || Infinity;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (apps/web/.env.local).");

const db = createBooksydeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const init = { headers: { "User-Agent": "Booksyde/1.0 (https://www.booksyde.co)" } };
const PAGE = 500;

console.log(`${apply ? "Applying" : "Dry run"}: authors with no photo${commons ? "" : " (Open Library only)"}\n`);
const tally = { updated: 0, photos: 0, commons: 0, nothing: 0, unreachable: 0 };
let seen = 0;
let after: string | null = process.argv.find((a) => a.startsWith("--from="))?.split("=")[1] ?? null;

// Page by id, so rows that gain a photo mid-run don't shift the pages.
while (seen < limit) {
  let query = db
    .from("authors")
    .select("id, name, open_library_id, bio, birth_date, death_date")
    .is("photo_url", null);
  if (!commons) query = query.not("open_library_id", "is", null);
  if (after) query = query.gt("id", after);
  const { data: authors, error } = await query.order("id").limit(Math.min(PAGE, limit - seen));
  if (error) throw error;
  if (authors.length === 0) break;
  seen += authors.length;
  console.log(`— from ${after ?? "the start"}`);
  after = authors[authors.length - 1].id;

  for (const a of authors) {
    const details = a.open_library_id ? await getOpenLibraryAuthor(a.open_library_id, init) : null;
    if (a.open_library_id && !details && !commons) {
      tally.unreachable++;
      continue;
    }
    const update: {
      photo_url?: string;
      photo_credit?: string;
      photo_credit_url?: string;
      bio?: string;
      birth_date?: string;
      death_date?: string;
    } = {};
    if (details?.photoUrl) update.photo_url = details.photoUrl;
    if (!a.bio && details?.bio) update.bio = details.bio;
    if (!a.birth_date && details?.birthDate) update.birth_date = details.birthDate;
    if (!a.death_date && details?.deathDate) update.death_date = details.deathDate;
    if (!update.photo_url && commons) {
      const portrait = await findAuthorPortrait(a.name, a.open_library_id).catch((e: unknown) => {
        console.error(`  ✗ ${a.name}: ${e instanceof Error ? e.message : e}`);
        return null;
      });
      if (portrait) {
        Object.assign(update, { photo_url: portrait.url, photo_credit: portrait.credit, photo_credit_url: portrait.creditUrl });
        tally.commons++;
      }
    }

    const fields = Object.keys(update);
    if (fields.length === 0) {
      tally.nothing++;
      continue;
    }
    tally.updated++;
    if (update.photo_url) tally.photos++;
    console.log(`${a.name.slice(0, 40).padEnd(40)} + ${fields.join(", ")}${update.photo_credit ? ` (${update.photo_credit})` : ""}`);
    if (apply) {
      const { error: writeError } = await db.from("authors").update(update).eq("id", a.id);
      if (writeError) console.error(`  ✗ ${writeError.message}`);
    }
  }
}

console.log(
  `\n${seen} checked · ${tally.updated} updated (${tally.photos} with a photo, ${tally.commons} of them from Commons) · ${tally.nothing} nothing new · ${tally.unreachable} unreachable`,
);
if (!apply && tally.updated) console.log("Dry run: re-run with --apply to write these.");
