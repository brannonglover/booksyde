import type { BooksydeClient } from "../client";
import type { Announcement, ReportReason } from "../schemas/announcement";
import { comingLabel } from "../utils/release";
import { authorMediaUrl } from "./authors";

/*
 * Authors' updates. As in author-studio.ts, the database decides who may write,
 * publish and see what.
 */

const FIELDS =
  "id, author_id, kind, title, body, image_path, link_url, published_at, hidden_at, hidden_reason, created_at, works ( id, title, cover_url, cover_color, release_date, release_confirmed )";

function shape<R extends { image_path: string | null; works: { release_date: string | null; release_confirmed: boolean } | null }>(
  client: BooksydeClient,
  { works, ...row }: R,
) {
  return {
    ...row,
    image_url: row.image_path ? authorMediaUrl(client, row.image_path) : null,
    book: works as R["works"],
    coming: works ? comingLabel(works) : null,
  };
}

/** An author's published updates, newest first. */
export async function getAuthorUpdates(client: BooksydeClient, authorId: string, limit = 3) {
  const { data, error } = await client
    .from("author_announcements")
    .select(FIELDS)
    .eq("author_id", authorId)
    // The author themself can also see drafts, and what's been taken down.
    .not("published_at", "is", null)
    .is("hidden_at", null)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => shape(client, row));
}

export type AuthorUpdate = Awaited<ReturnType<typeof getAuthorUpdates>>[number];

/** Everything an author has written, for Author Studio: drafts first, then newest. */
export async function getMyAnnouncements(client: BooksydeClient, authorId: string) {
  const { data, error } = await client
    .from("author_announcements")
    .select(FIELDS)
    .eq("author_id", authorId)
    .order("published_at", { ascending: false, nullsFirst: true })
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row) => shape(client, row));
}

/** One of an author's updates, or null. */
export async function getAnnouncement(client: BooksydeClient, authorId: string, id: string) {
  const { data, error } = await client.from("author_announcements").select(FIELDS).match({ author_id: authorId, id }).maybeSingle();
  if (error) throw error;
  return data && shape(client, data);
}

/** Why the database refused, in words. */
export const ANNOUNCEMENT_ERRORS: Record<string, string> = {
  not_yours: "This isn’t yours to change any more.",
  not_their_book: "That isn’t one of your books any more. Choose another, or none.",
  already_published: "This one’s already published.",
  too_many_today: "You’ve published three updates in the last day, which is the limit. It’s saved as a draft for tomorrow.",
};

/** Saves a new draft (no id) or changes an update. Returns its id. */
export async function saveAnnouncement(client: BooksydeClient, authorId: string, id: string | null, input: Announcement & { image_path: string | null }) {
  const table = client.from("author_announcements");
  const { data, error } = await (id
    ? table.update(input).match({ id, author_id: authorId }).select("id")
    : table.insert({ ...input, author_id: authorId }).select("id"));
  if (error) throw new Error(error.message);
  // Not theirs: row level security matches no rows rather than failing.
  if (!data?.[0]) throw new Error("not_yours");
  return data[0].id;
}

/** Publishes a draft. Returns how many followers' inboxes it went to. */
export async function publishAnnouncement(client: BooksydeClient, id: string) {
  const { data, error } = await client.rpc("publish_announcement", { p_announcement: id });
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteAnnouncement(client: BooksydeClient, authorId: string, id: string) {
  const { data, error } = await client.from("author_announcements").delete().match({ id, author_id: authorId }).select("image_path");
  if (error) throw error;
  if (!data?.length) throw new Error("not_yours");
  await removeAnnouncementPicture(client, data[0].image_path);
}

/** Puts a picture in the author's folder, to go with an update. Returns its path. */
export async function uploadAnnouncementPicture(client: BooksydeClient, authorId: string, picture: Blob) {
  // Hard to guess: a draft may be a cover nobody has seen yet.
  const path = `${authorId}/update-${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from("author-media").upload(path, picture, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

/** A leftover file only costs storage, so this never fails. */
export async function removeAnnouncementPicture(client: BooksydeClient, path: string | null) {
  if (path) await client.storage.from("author-media").remove([path]).catch(() => {});
}

/** Reports an update to us. Reporting twice is harmless. */
export async function reportAnnouncement(client: BooksydeClient, id: string, reason: ReportReason, note: string) {
  const { error } = await client.rpc("report_announcement", { p_announcement: id, p_reason: reason, p_note: note.trim().slice(0, 1000) || undefined });
  if (error) throw new Error(error.message);
}
