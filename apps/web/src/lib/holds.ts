import "server-only";

import { type Hold, MAX_OPEN_HOLDS } from "@booksyde/shared";
import { revalidateTag } from "next/cache";
import { resolveGoodreadsBook } from "./goodreads-import";
import { renderHoldFilled } from "./hold-email";
import { adminClient } from "./monthly-picks";
import { SUPPORT_EMAIL, siteUrl } from "./site";
import { supabaseUrl } from "./supabase/env";

/*
 * "Place a hold" (see the book_holds migration): a reader leaves the title,
 * author and/or ISBN of a book that's neither on Booksyde nor on Open Library,
 * and we keep looking for it.
 *
 * - Placing one (web search page, or POST /api/holds from the app) looks once
 *   straight away, in the background.
 * - A daily sweep (/api/cron/holds) looks again for every open hold, least
 *   recently checked first, and lets a hold lapse after LAPSE_DAYS.
 *
 * Looking reuses the Goodreads import's matcher (resolveGoodreadsBook): our
 * catalogue, then Open Library, then Google Books, by ISBN and by title and
 * author. When the book turns up it joins the catalogue, goes on the reader's
 * Want to read shelf (unless it's on one of their shelves already), and the
 * reader gets one email (claimed before sending, handed back if it fails).
 */

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
const resendKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.HOLDS_FROM || process.env.WELCOME_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";

export const canPlaceHolds = Boolean(supabaseUrl && secretKey);
const canEmail = Boolean(canPlaceHolds && resendKey);

/** How long we keep looking before a hold lapses. */
const LAPSE_DAYS = 90;

type HoldRow = { id: string; user_id: string; title: string; author: string | null; isbn13: string | null; created_at: string; checks: number };

export type PlaceHoldResult = { ok: true; id: string; duplicate: boolean } | { ok: false; error: string };

/** Files a hold for a reader. `userId` must come from their session or access token, never from the request body. */
export async function placeHold(userId: string, hold: Hold): Promise<PlaceHoldResult> {
  if (!canPlaceHolds) return { ok: false, error: "Holds aren’t set up yet." };
  const db = adminClient();

  const { data: open, error } = await db
    .from("book_holds")
    .select("id, title, author, isbn13")
    .eq("user_id", userId)
    .is("filled_at", null)
    .is("lapsed_at", null);
  if (error) throw error;

  // The same book twice is one hold.
  const key = (s: string | null) => (s ?? "").normalize("NFD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const same = open.find(
    (h) => (hold.isbn && h.isbn13 === hold.isbn) || (key(h.title) === key(hold.title) && key(h.author) === key(hold.author)),
  );
  if (same) return { ok: true, id: same.id, duplicate: true };
  if (open.length >= MAX_OPEN_HOLDS) {
    return { ok: false, error: `You already have ${MAX_OPEN_HOLDS} holds waiting. Cancel one to place another.` };
  }

  const { data, error: insertError } = await db
    .from("book_holds")
    .insert({ user_id: userId, title: hold.title, author: hold.author, isbn13: hold.isbn })
    .select("id")
    .single();
  if (insertError) throw insertError;
  return { ok: true, id: data.id, duplicate: false };
}

/** Looks for one hold now. Never throws: a hold that can't be checked is tried again by the sweep. */
export async function checkHoldQuietly(holdId: string) {
  try {
    const { data } = await adminClient()
      .from("book_holds")
      .select("id, user_id, title, author, isbn13, created_at, checks")
      .eq("id", holdId)
      .is("filled_at", null)
      .maybeSingle();
    if (data) await checkHold(data);
  } catch (e) {
    console.error(`[holds] checking ${holdId} failed:`, e);
  }
}

/** Looks for a hold's book; fills the hold if it turns up. True when filled. */
async function checkHold(hold: HoldRow): Promise<boolean> {
  const db = adminClient();
  let workId: string | null = null;
  try {
    ({ workId } = await resolveGoodreadsBook({
      title: hold.title,
      author: hold.author,
      isbn13: hold.isbn13,
      status: "want_to_read",
      finishedOn: null,
      addedOn: null,
      rating: null,
      review: null,
      hasSpoilers: false,
      shelves: [],
    }));
  } finally {
    // Count the look either way, so a hold Open Library keeps failing on still moves down the queue.
    await db
      .from("book_holds")
      .update({ checked_at: new Date().toISOString(), checks: hold.checks + 1 })
      .eq("id", hold.id);
  }
  if (!workId) return false;

  // Claim the fill: only the first caller gets a row back.
  const { data: claimed, error } = await db
    .from("book_holds")
    .update({ work_id: workId, filled_at: new Date().toISOString() })
    .eq("id", hold.id)
    .is("filled_at", null)
    .select("id");
  if (error) throw error;
  if (!claimed?.length) return false;

  // Onto Want to read, unless the reader has already shelved it somewhere.
  const { error: shelfError } = await db
    .from("user_books")
    .upsert({ user_id: hold.user_id, work_id: workId, status: "want_to_read" }, { onConflict: "user_id,work_id", ignoreDuplicates: true });
  if (shelfError) console.error(`[holds] shelving ${workId} for ${hold.user_id} failed:`, shelfError);

  // A new book: searches and drawers should find it now.
  for (const tag of ["catalog-search", "catalog-drawers", "featured", "season-picks"]) revalidateTag(tag, { expire: 0 });

  await notify(hold.id);
  return true;
}

/** First name only, as in the welcome letter. */
function nameFor(profile: { display_name: string | null; username: string } | null): string | null {
  if (!profile) return null;
  const first = profile.display_name?.trim().split(/\s+/)[0];
  if (first) return first;
  return profile.username.startsWith("reader_") ? null : profile.username;
}

/** Emails the reader that their hold came in, once. Never throws; a failed send is retried by the sweep. */
async function notify(holdId: string) {
  if (!canEmail) return;
  const db = adminClient();
  const { data: claimed } = await db
    .from("book_holds")
    .update({ notified_at: new Date().toISOString() })
    .eq("id", holdId)
    .not("filled_at", "is", null)
    .is("notified_at", null)
    .select("user_id, title, author, work_id");
  const hold = claimed?.[0];
  if (!hold?.work_id) return;

  try {
    const { data: auth } = await db.auth.admin.getUserById(hold.user_id);
    const email = auth?.user?.email;
    if (!email) return;
    const [{ data: profile }, { data: work }] = await Promise.all([
      db.from("profiles").select("display_name, username").eq("id", hold.user_id).maybeSingle(),
      db
        .from("works")
        .select("title, cover_url, work_contributors ( position, role, authors ( name ) )")
        .eq("id", hold.work_id)
        .maybeSingle(),
    ]);
    const author =
      [...(work?.work_contributors ?? [])]
        .filter((c) => c.role === "author")
        .sort((a, b) => a.position - b.position)
        .map((c) => c.authors?.name)
        .filter(Boolean)
        .join(" & ") || hold.author;
    const { subject, html, text } = renderHoldFilled({
      name: nameFor(profile),
      title: work?.title ?? hold.title,
      author,
      coverUrl: work?.cover_url ?? null,
      bookUrl: `${siteUrl}/books/${hold.work_id}`,
      siteUrl,
    });
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `hold-${holdId}` },
      body: JSON.stringify({ from, to: [email], reply_to: SUPPORT_EMAIL, subject, html, text }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  } catch (e) {
    console.error(`[holds] emailing about ${holdId} failed:`, e);
    // Hand the claim back so the sweep tries again.
    await db.from("book_holds").update({ notified_at: null }).eq("id", holdId);
  }
}

export type HoldSweepResult = { checked: number; filled: number; failed: number; lapsed: number; emailed: number; remaining: boolean };

/** The daily sweep: lapses old holds, retries unsent emails, then looks for open holds until `deadline`. */
export async function sweepHolds({ deadline }: { deadline: number }): Promise<HoldSweepResult> {
  const db = adminClient();
  const result: HoldSweepResult = { checked: 0, filled: 0, failed: 0, lapsed: 0, emailed: 0, remaining: false };

  const lapseBefore = new Date(Date.now() - LAPSE_DAYS * 24 * 60 * 60_000).toISOString();
  const { data: lapsed, error: lapseError } = await db
    .from("book_holds")
    .update({ lapsed_at: new Date().toISOString() })
    .is("filled_at", null)
    .is("lapsed_at", null)
    .lt("created_at", lapseBefore)
    .select("id");
  if (lapseError) throw lapseError;
  result.lapsed = lapsed.length;

  // Filled holds whose email failed last time.
  const { data: unsent } = await db.from("book_holds").select("id").not("filled_at", "is", null).is("notified_at", null).limit(50);
  for (const { id } of unsent ?? []) {
    await notify(id);
    result.emailed += 1;
  }

  // Not looked at today (the moment a hold is placed counts as a look).
  const lookedToday = new Date(Date.now() - 20 * 60 * 60_000).toISOString();
  const { data: open, error } = await db
    .from("book_holds")
    .select("id, user_id, title, author, isbn13, created_at, checks")
    .is("filled_at", null)
    .is("lapsed_at", null)
    .or(`checked_at.is.null,checked_at.lt.${lookedToday}`)
    .order("checked_at", { ascending: true, nullsFirst: true })
    .limit(300);
  if (error) throw error;

  for (const hold of open) {
    if (Date.now() > deadline) {
      result.remaining = true;
      break;
    }
    try {
      if (await checkHold(hold)) result.filled += 1;
      result.checked += 1;
    } catch (e) {
      console.error(`[holds] sweep: ${hold.id} failed:`, e);
      result.failed += 1;
    }
  }
  return result;
}
