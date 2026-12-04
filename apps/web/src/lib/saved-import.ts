"use client";

import type { GoodreadsBook, GoodreadsRowOutcome as RowOutcome } from "@booksyde/shared";

/*
 * A Goodreads import in progress, kept in this browser so a reader can leave
 * the page (or have their phone put it to sleep) and pick up where it
 * stopped. IndexedDB, because a big export is more than localStorage holds.
 * Every call fails quietly: without storage the import still runs, it just
 * can't be resumed.
 */

export type SavedImport = {
  fileName: string;
  books: GoodreadsBook[];
  includeReviews: boolean;
  /** One per book; null for books not tried yet. */
  outcomes: (RowOutcome | null)[];
  savedAt: number;
};

const DB = "booksyde";
const STORE = "imports";
const KEY = "goodreads";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T | null> {
  try {
    const db = await open();
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    }).finally(() => db.close());
  } catch {
    return null;
  }
}

export const loadImport = () => run<SavedImport | undefined>("readonly", (s) => s.get(KEY)).then((v) => v ?? null);
export const saveImport = (saved: SavedImport) => run("readwrite", (s) => s.put(saved, KEY));
export const clearImport = () => run("readwrite", (s) => s.delete(KEY));
