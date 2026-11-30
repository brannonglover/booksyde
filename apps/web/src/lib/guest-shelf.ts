import type { ReadingStatus } from "@booksyde/types";

/*
 * "Try before joining": a visitor who isn't signed in can still shelve books. They're kept
 * in this browser's localStorage until the visitor signs up or signs in, when
 * components/guest-shelf-sync.tsx moves them onto their account and clears them here.
 * (Client components only.)
 */

const KEY = "booksyde:guest-shelf";
/** Plenty to try the site; past this, joining is the way to keep more. */
export const GUEST_SHELF_LIMIT = 50;

export type GuestBook = { workId: string; status: ReadingStatus };

export function readGuestShelf(): GuestBook[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((b): b is GuestBook => typeof b?.workId === "string" && typeof b?.status === "string")
      : [];
  } catch {
    return [];
  }
}

export function guestStatus(workId: string): ReadingStatus | null {
  return readGuestShelf().find((b) => b.workId === workId)?.status ?? null;
}

/** Shelves (or, with null, unshelves) a book for a visitor. False if storage isn't available. */
export function setGuestStatus(workId: string, status: ReadingStatus | null): boolean {
  const rest = readGuestShelf().filter((b) => b.workId !== workId);
  const books = status ? [{ workId, status }, ...rest].slice(0, GUEST_SHELF_LIMIT) : rest;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(books));
    return true;
  } catch {
    return false;
  }
}

export function clearGuestShelf() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
