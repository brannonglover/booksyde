import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMyReadingStatus, setReadingStatus } from '@booksyde/shared';
import type { ReadingStatus } from '@booksyde/types';
import { useSyncExternalStore } from 'react';

import { AnalyticsEvent, capture, captureShelving } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

/*
 * "Try before joining", as on the website (apps/web/src/lib/guest-shelf.ts): a reader who
 * isn't signed in can still shelve books. They're kept on this phone until the reader signs up
 * or signs in, when they move onto the account and are cleared here.
 */

const KEY = 'booksyde:guest-shelf';
/** Plenty to try the app; past this, joining is the way to keep more. */
export const GUEST_SHELF_LIMIT = 50;

export type GuestBook = { workId: string; status: ReadingStatus };

let books: GuestBook[] = [];
const listeners = new Set<() => void>();

function publish(next: GuestBook[]) {
  books = next;
  listeners.forEach((l) => l());
}

function save() {
  AsyncStorage.setItem(KEY, JSON.stringify(books)).catch(() => {});
}

// Read once at launch; until then the shelf reads as empty.
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(parsed)) {
      publish(parsed.filter((b): b is GuestBook => typeof b?.workId === 'string' && typeof b?.status === 'string'));
    }
  })
  .catch(() => {});

export function guestStatus(workId: string): ReadingStatus | null {
  return books.find((b) => b.workId === workId)?.status ?? null;
}

/** Shelves (or, with null, unshelves) a book for a reader who hasn't joined yet. */
export function setGuestStatus(workId: string, status: ReadingStatus | null) {
  captureShelving(workId, status, books.find((b) => b.workId === workId)?.status ?? null, { guest: true });
  const rest = books.filter((b) => b.workId !== workId);
  publish(status ? [{ workId, status }, ...rest].slice(0, GUEST_SHELF_LIMIT) : rest);
  save();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The books saved on this phone, kept up to date. */
export function useGuestShelf() {
  return useSyncExternalStore(subscribe, () => books);
}

let syncing = false;

/** Moves the saved books onto the signed-in reader's account. A book already on their shelves keeps that shelf. */
async function sync() {
  await loaded;
  if (!books.length || syncing || !supabase) return;
  const client = supabase;
  const { data } = await client.auth.getSession();
  if (!data.session) return;

  syncing = true;
  try {
    for (const book of books) {
      try {
        if (await getMyReadingStatus(client, book.workId)) continue;
        await setReadingStatus(client, book.workId, book.status);
      } catch {
        // A book that's gone from the catalogue, say: skip it rather than keep retrying.
      }
    }
    capture(AnalyticsEvent.GuestShelfSaved, { books: books.length });
    publish([]);
    AsyncStorage.removeItem(KEY).catch(() => {});
  } finally {
    syncing = false;
  }
}

/** Call once at launch: syncs now if someone's signed in, and again whenever someone signs in. */
export function startGuestShelfSync() {
  if (!supabase) return;
  sync().catch(() => {});
  supabase.auth.onAuthStateChange((event) => {
    // Supabase recommends not awaiting other Supabase calls inside this callback.
    if (event === 'SIGNED_IN') setTimeout(() => sync().catch(() => {}), 0);
  });
}
