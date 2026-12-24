import { getMyReview } from '@booksyde/shared';
import { useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';

type Prompt = { id: string; title: string; onReviewed?: () => void };

// iOS won't open one sheet while another is closing, so let the shelf or page sheet finish first.
const SheetCloseMs = 500;

let current: Prompt | null = null;
let latest = 0;
const listeners = new Set<() => void>();

function set(next: Prompt | null) {
  current = next;
  listeners.forEach((l) => l());
}

/**
 * Ask a signed-in reader how a book was, right after they mark it finished
 * somewhere other than its own page (which has the same card built in).
 * Skipped when they've already reviewed it. `onReviewed` runs after each save.
 */
export async function promptReview(book: { id: string; title: string }, onReviewed?: () => void) {
  if (!supabase) return;
  const turn = ++latest;
  try {
    const [mine] = await Promise.all([getMyReview(supabase, book.id), new Promise((r) => setTimeout(r, SheetCloseMs))]);
    if (!mine && turn === latest) set({ id: book.id, title: book.title, onReviewed });
  } catch {
    // The book is already on their Read shelf; they can still review it from its page.
  }
}

export function closeReviewPrompt() {
  latest++;
  set(null);
}

export function useReviewPrompt() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
