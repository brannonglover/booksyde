import "server-only";

import { createBooksydeClient, getGoogleBooksVolume, type GoogleBooksMatch, openLibraryTags } from "@booksyde/shared";
import { inspectCover, pickCover } from "./covers";
import { findAuthorByName, findCatalogueMatch, userAgent } from "./open-library-import";
import { supabaseUrl } from "./supabase/env";

/*
 * A book page for a book Open Library doesn't have, built from Google Books:
 * newer and self-published books often reach Google (through publishers'
 * and Play Books' feeds) long before anyone catalogues them on Open Library.
 * Used by the Goodreads import and by search, once Open Library has come up empty.
 *
 * When Open Library catches up, its import finds this work by ISBN or by
 * title and author (findCatalogueMatch) and adopts it rather than filing it twice.
 */

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

/** Bypasses RLS: only for catalogue writes whose data came from Google Books, never from a visitor. */
function adminClient() {
  return createBooksydeClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Adds a Google Books volume to the catalogue (or finds it there, by ISBN or
 * title and author) and returns its work id. Null if it can't be added.
 */
export async function importGoogleBooksVolume(volume: GoogleBooksMatch): Promise<string | null> {
  if (!supabaseUrl || !secretKey || !volume.authors.length) return null;

  const held = await findCatalogueMatch({ title: volume.title, authors: volume.authors, isbns: volume.isbns });
  if (held) return held.id;

  // A checked cover by ISBN first; failing that, the volume's own image if it passes the same checks.
  const cover =
    (await pickCover({ isbns: volume.isbns.slice(0, 2), init: userAgent })) ??
    (volume.coverUrl && (await inspectCover(volume.coverUrl, userAgent)).ok ? { url: volume.coverUrl, source: "google_books" as const } : null);

  const db = adminClient();
  const { data: work, error } = await db
    .from("works")
    .insert({
      title: volume.title,
      subtitle: volume.subtitle,
      description: volume.description,
      first_published_year: volume.year,
      cover_url: cover?.url ?? null,
      cover_source: cover?.source ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;

  for (const [position, name] of volume.authors.slice(0, 3).entries()) {
    const found = await findAuthorByName(db, name);
    let authorId = found?.id ?? null;
    if (!authorId) {
      const created = await db.from("authors").insert({ name }).select("id").single();
      if (created.error) continue;
      authorId = created.data.id;
    }
    await db.from("work_contributors").insert({ work_id: work.id, author_id: authorId, role: "author", position });
  }

  // One edition so the ISBN finds it next time (without the ISBN if another work already has it).
  const isbn = volume.isbns[0] ?? null;
  if (isbn || volume.pageCount) {
    const edition = {
      work_id: work.id,
      isbn_13: isbn,
      published_date: volume.publishedDate,
      page_count: volume.pageCount,
      format: "other" as const,
    };
    const { error: editionError } = await db.from("editions").insert(edition);
    if (editionError && isbn) await db.from("editions").insert({ ...edition, isbn_13: null });
  }

  // Google's categories read like Open Library's subjects ("Fiction / Romance / Contemporary").
  const slugs = openLibraryTags(volume.categories);
  if (slugs.length) {
    const { data: tags } = await db.from("tags").select("id").in("slug", slugs);
    if (tags?.length) await db.from("work_tags").insert(tags.map((t) => ({ work_id: work.id, tag_id: t.id, votes: 1 })));
  }

  return work.id;
}

/**
 * The same for a volume a reader picked in search. Only its id comes from the
 * reader; the details are fetched from Google again here.
 */
export async function importGoogleBooksId(id: string): Promise<string | null> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey) return null;
  const volume = await getGoogleBooksVolume(id, apiKey, { cache: "no-store" });
  return volume && importGoogleBooksVolume(volume);
}
