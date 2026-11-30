"use client";

import { getMyReadingStatus, setReadingStatus } from "@booksyde/shared";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { captureEvent } from "@/components/analytics";
import { SHELF_CHANGED_EVENT, type ShelfChangedDetail } from "@/components/shelf-book";
import { AnalyticsEvent } from "@/lib/analytics";
import { clearGuestShelf, readGuestShelf } from "@/lib/guest-shelf";
import { createClient } from "@/lib/supabase/client";

/*
 * Moves the books a visitor shelved before joining (lib/guest-shelf.ts) onto their account,
 * as soon as there's a signed-in reader in this browser: right after signing up or in, or on
 * any later page load. A book they'd already shelved on their account keeps that shelf.
 */

let syncing = false;

async function sync(router: ReturnType<typeof useRouter>) {
  const books = readGuestShelf();
  if (!books.length || syncing) return;
  const client = createClient();
  const { data } = await client.auth.getUser();
  if (!data.user) return;

  syncing = true;
  try {
    let saved = 0;
    for (const book of books) {
      try {
        if (await getMyReadingStatus(client, book.workId)) continue;
        await setReadingStatus(client, book.workId, book.status);
        saved += 1;
        window.dispatchEvent(
          new CustomEvent<ShelfChangedDetail>(SHELF_CHANGED_EVENT, { detail: { workId: book.workId, status: book.status } }),
        );
      } catch {
        // A book that's gone from the catalogue, say: skip it rather than keep retrying.
      }
    }
    clearGuestShelf();
    if (saved) {
      captureEvent(AnalyticsEvent.GuestShelfSaved, { books: saved });
      router.refresh();
    }
  } finally {
    syncing = false;
  }
}

export function GuestShelfSync() {
  const router = useRouter();
  useEffect(() => {
    sync(router).catch(() => {});
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") sync(router).catch(() => {});
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
  return null;
}
