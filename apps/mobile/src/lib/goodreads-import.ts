import type { GoodreadsBook, GoodreadsRowOutcome } from '@booksyde/shared';
import { File, Paths } from 'expo-file-system';

import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * The app's side of a Goodreads import: batches go to the website's
 * /api/import/goodreads (which matches and shelves them as the signed-in
 * reader), and progress is kept in a file so the import survives the app
 * being closed. A file rather than AsyncStorage, because a big export with
 * reviews is several megabytes.
 */

export type Outcomes = (GoodreadsRowOutcome | null)[];
export type SavedImport = { fileName: string; books: GoodreadsBook[]; includeReviews: boolean; outcomes: Outcomes; savedAt: number };

const progressFile = () => new File(Paths.document, 'goodreads-import.json');

export async function loadImport(): Promise<SavedImport | null> {
  try {
    const file = progressFile();
    return file.exists ? (JSON.parse(await file.text()) as SavedImport) : null;
  } catch {
    return null;
  }
}

export function saveImport(saved: SavedImport) {
  try {
    const file = progressFile();
    if (!file.exists) file.create();
    file.write(JSON.stringify(saved));
  } catch {
    // Without the file the import still runs; it just can't be resumed.
  }
}

export function clearImport() {
  try {
    const file = progressFile();
    if (file.exists) file.delete();
  } catch {
    // Nothing to clear.
  }
}

export type BatchResult = { ok: true; outcomes: GoodreadsRowOutcome[] } | { ok: false; error: 'signed-out' | 'unavailable' | 'failed' };

/** Shelve one batch (at most GOODREADS_BATCH_SIZE books) for the signed-in reader. */
export async function importBatch(books: GoodreadsBook[], includeReviews: boolean): Promise<BatchResult> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: 'signed-out' };
  try {
    const res = await fetch(`${webUrl}/api/import/goodreads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ books, includeReviews }),
    });
    if (res.status === 401) return { ok: false, error: 'signed-out' };
    if (res.status === 503) return { ok: false, error: 'unavailable' };
    const json = (await res.json()) as { rows?: { outcome: GoodreadsRowOutcome }[] };
    if (!res.ok || !json.rows || json.rows.length !== books.length) return { ok: false, error: 'failed' };
    return { ok: true, outcomes: json.rows.map((r) => r.outcome) };
  } catch {
    return { ok: false, error: 'failed' };
  }
}
