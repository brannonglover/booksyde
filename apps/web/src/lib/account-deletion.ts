import "server-only";

import { createBooksydeClient } from "@booksyde/shared";
import { revalidateTag } from "next/cache";
import { authorTags, clearAuthorMedia } from "./author-claims";
import { supabaseUrl } from "./supabase/env";

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
export const canDeleteAccounts = Boolean(supabaseUrl && secretKey);

/** Bypasses RLS: only ever call it with a user id taken from a verified session, never from the request body. */
function adminClient() {
  return createBooksydeClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The reader a Supabase access token belongs to, or null if it isn't valid. The app sends this as a Bearer token. */
export async function userIdForAccessToken(token: string): Promise<string | null> {
  if (!canDeleteAccounts || !token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

/**
 * Permanently delete a reader and everything they made.
 *
 * Deleting the auth user cascades through `profiles` to shelves, reading
 * sessions, reviews, likes, comments, club posts, follows, activities and
 * email preferences. A few things don't follow on their own:
 *
 * - Clubs they own would cascade away too, taking everyone else's discussion
 *   with them. So each one passes to the next member first (a moderator if
 *   there is one, otherwise whoever joined earliest). A club with no one else
 *   in it goes with its owner.
 * - Their photos in the `avatars` bucket, which Postgres can't delete.
 * - Author pages they manage. The author and the books are the catalogue's and
 *   stay, but the biography, links and pictures they added go; the badge comes
 *   off by itself.
 */
export async function deleteAccount(userId: string) {
  if (!canDeleteAccounts) throw new Error("SUPABASE_SECRET_KEY is not set, so accounts can't be deleted.");
  const db = adminClient();

  await handOverClubs(db, userId);
  await removeAvatars(db, userId);
  const pages = await clearAuthorPages(db, userId);

  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
  // Afterwards, so the badge is gone too. Not updateTag: the app deletes accounts through a route handler.
  for (const tag of pages) revalidateTag(tag, { expire: 0 });
}

type Db = ReturnType<typeof adminClient>;

async function handOverClubs(db: Db, userId: string) {
  const { data: owned, error } = await db.from("clubs").select("id").eq("owner_id", userId);
  if (error) throw error;

  for (const club of owned ?? []) {
    const { data: members, error: membersError } = await db
      .from("club_members")
      .select("user_id, role, joined_at")
      .eq("club_id", club.id)
      .neq("user_id", userId)
      .order("joined_at", { ascending: true });
    if (membersError) throw membersError;

    const heir = members?.find((m) => m.role === "moderator") ?? members?.[0];
    if (!heir) continue; // No one else: the club goes with its owner.

    const { error: ownerError } = await db.from("clubs").update({ owner_id: heir.user_id }).eq("id", club.id);
    if (ownerError) throw ownerError;
    const { error: roleError } = await db
      .from("club_members")
      .update({ role: "owner" })
      .eq("club_id", club.id)
      .eq("user_id", heir.user_id);
    if (roleError) throw roleError;
  }
}

/** Returns the cache tags of the pages that showed them. */
async function clearAuthorPages(db: Db, userId: string): Promise<string[]> {
  const tags: string[] = [];
  const { data: managed, error } = await db.from("author_managers").select("author_id").eq("user_id", userId);
  if (error) throw error;
  for (const { author_id } of managed ?? []) {
    await clearAuthorMedia(author_id);
    const { error: profileError } = await db.from("author_profiles").delete().eq("author_id", author_id);
    if (profileError) throw profileError;
    tags.push(...(await authorTags(db, author_id)));
  }
  return tags;
}

async function removeAvatars(db: Db, userId: string) {
  const bucket = db.storage.from("avatars");
  // Photos live flat in a folder named by the reader's id; page through in case there are many.
  for (let page = 0; page < 20; page++) {
    const { data, error } = await bucket.list(userId, { limit: 100 });
    if (error) throw error;
    const paths = (data ?? []).filter((f) => f.id).map((f) => `${userId}/${f.name}`);
    if (!paths.length) return;
    const { data: removed, error: removeError } = await bucket.remove(paths);
    if (removeError) throw removeError;
    if (!removed?.length) break;
  }
  throw new Error(`Couldn't clear every photo out of avatars/${userId}.`);
}
