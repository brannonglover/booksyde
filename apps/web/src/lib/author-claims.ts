import "server-only";

import type { BooksydeClient } from "@booksyde/shared";
import { type ClaimLetterKind, renderBookLetter, renderClaimLetter, renderTakenDownLetter } from "./claim-email";
import { adminClient } from "./monthly-picks";
import { siteUrl, SUPPORT_EMAIL } from "./site";
import { supabaseUrl } from "./supabase/env";

/*
 * What an author's claim needs beyond the reader's own session: the emails
 * about it (Resend), and clearing a page's pictures when it changes hands.
 * Only call these after the database has accepted the change they're about.
 */

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
const resendKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.WELCOME_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";
const hasSecret = Boolean(supabaseUrl && secretKey);

async function send(to: string, mail: { subject: string; html?: string; text: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], reply_to: SUPPORT_EMAIL, ...mail }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** Writes to a reader, by first name if they've given one. False when it couldn't be sent. */
async function emailReader(userId: string, about: string, letter: (name: string | null) => { subject: string; html: string; text: string }) {
  if (!hasSecret || !resendKey) return false;
  try {
    const db = adminClient();
    const [{ data: auth }, { data: profile }] = await Promise.all([
      db.auth.admin.getUserById(userId),
      db.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    ]);
    const email = auth.user?.email;
    if (!email) return false;
    await send(email, letter(profile?.display_name?.trim().split(/\s+/)[0] || null));
    return true;
  } catch (e) {
    console.error(`[author studio] emailing about "${about}" failed`, e);
    return false;
  }
}

/** Tells a claimant what was decided. False when it couldn't be sent; the claim shows the same in Author Studio. */
export function emailClaimant(
  userId: string,
  { authorId, ...letter }: { kind: ClaimLetterKind; authorName: string; message: string | null; authorId?: string | null },
): Promise<boolean> {
  const path = letter.kind === "approved" && authorId ? `/studio/${authorId}` : letter.kind === "revoked" ? "/" : "/studio";
  return emailReader(userId, letter.kind, (name) => renderClaimLetter({ ...letter, name, url: `${siteUrl}${path}`, siteUrl }));
}

/** Tells an author what became of a book they asked us to add or correct. My Books shows the same. */
export function emailBookDecision(
  userId: string,
  { authorId, workId, ...letter }: { approved: boolean; correction: boolean; bookTitle: string; message: string | null; authorId: string; workId: string | null },
): Promise<boolean> {
  const path = letter.approved && workId ? `/books/${workId}` : `/studio/${authorId}/books`;
  return emailReader(userId, letter.approved ? "book approved" : "book turned down", (name) =>
    renderBookLetter({ ...letter, name, url: `${siteUrl}${path}`, siteUrl }),
  );
}

/** Tells whoever manages an author that we've taken down one of their updates. Author Studio says the same. */
export async function emailTakenDown(authorId: string, { id, ...letter }: { id: string; authorName: string; title: string; message: string }): Promise<boolean> {
  if (!hasSecret) return false;
  const { data } = await adminClient().from("author_managers").select("user_id").eq("author_id", authorId).maybeSingle();
  if (!data) return false;
  return emailReader(data.user_id, "update taken down", (name) =>
    renderTakenDownLetter({ ...letter, name, url: `${siteUrl}/studio/${authorId}/announcements/${id}`, siteUrl }),
  );
}

/** Lets us know a book request is waiting. */
export async function announceBookRequest(id: string, bookTitle: string, authorName: string) {
  if (!resendKey) return;
  await send(SUPPORT_EMAIL, {
    subject: `Book request to review: ${bookTitle}`,
    text: `${authorName} has sent us something about “${bookTitle}”.\n\n${siteUrl}/admin/books/${id}`,
  }).catch((e: unknown) => console.error("[author studio] telling support failed", e));
}

/** Lets us know a claim is waiting. No evidence in it: that stays behind /admin. */
export async function announceClaim(claimId: string, authorName: string) {
  if (!resendKey) return;
  await send(SUPPORT_EMAIL, {
    subject: `Author claim to review: ${authorName}`,
    text: `Someone has claimed ${authorName}’s page.\n\n${siteUrl}/admin/claims/${claimId}`,
  }).catch((e: unknown) => console.error("[author claims] telling support failed", e));
}

/** The address a claimant signs in with, to set beside the evidence. For admins' eyes only. */
export async function accountEmail(userId: string): Promise<string | null> {
  if (!hasSecret) return null;
  const { data } = await adminClient().auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

/** Empties an author's folder in the author-media bucket. */
export async function clearAuthorMedia(authorId: string) {
  if (!hasSecret) return;
  const bucket = adminClient().storage.from("author-media");
  for (let page = 0; page < 20; page++) {
    const { data, error } = await bucket.list(authorId, { limit: 100 });
    if (error) throw error;
    const paths = (data ?? []).filter((f) => f.id).map((f) => `${authorId}/${f.name}`);
    if (!paths.length) return;
    const { error: removeError } = await bucket.remove(paths);
    if (removeError) throw removeError;
  }
}

/** The cache tags of every page showing an author's name, badge, photo or words: theirs, search, and their books'. */
export async function authorTags(client: BooksydeClient, authorId: string): Promise<string[]> {
  const { data } = await client.from("work_contributors").select("work_id").eq("author_id", authorId).limit(500);
  return [`author:${authorId}`, "catalog-search", ...new Set((data ?? []).map((w) => `work:${w.work_id}`))];
}
