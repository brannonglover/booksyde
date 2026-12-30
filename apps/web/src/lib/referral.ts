import "server-only";

import { type BooksydeClient, recordAuthorReferral } from "@booksyde/shared";
import { cookies } from "next/headers";
import { AnalyticsEvent } from "./analytics";
import { captureServerEvent } from "./analytics-server";
import { REFERRAL_COOKIE, REFERRAL_VALUE } from "./referral-cookie";

/**
 * Credits the author whose link brought a reader who has just joined. `supabase`
 * is signed in as them: the database checks for itself that the account is new.
 * Never worth holding up a sign-up for.
 */
export async function creditAuthor(supabase: BooksydeClient, userId: string) {
  try {
    const jar = await cookies();
    const from = jar.get(REFERRAL_COOKIE)?.value;
    if (!from) return;
    jar.delete(REFERRAL_COOKIE);
    if (!REFERRAL_VALUE.test(from)) return;
    const authorId = await recordAuthorReferral(supabase, from);
    if (authorId) captureServerEvent(userId, AnalyticsEvent.AuthorReferredSignup, { author_id: authorId });
  } catch (e) {
    console.error("[referral] crediting an author failed", e);
  }
}
