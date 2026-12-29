import type { Database } from "@booksyde/types";
import type { BooksydeClient } from "../client";
import { announcementLabel } from "../schemas/announcement";
import { comingLabel, formatDay } from "../utils/release";

/*
 * A reader's inbox: updates and new books from the authors they follow, and
 * books they've asked to hear about. Only they can read it.
 */

export type Notice = Database["public"]["Functions"]["my_notifications"]["Returns"][number];

/** The signed-in reader's notices, newest first. `skip`: how many have been shown already. */
export async function getNotices(client: BooksydeClient, { limit = 30, skip = 0 }: { limit?: number; skip?: number } = {}): Promise<Notice[]> {
  const { data, error } = await client.rpc("my_notifications", { max_results: limit, skip });
  if (error) throw error;
  return data ?? [];
}

/** How many are unread. None if it can't be told (signed out, or before the migration runs). */
export async function countUnreadNotices(client: BooksydeClient): Promise<number> {
  const { data, error } = await client.rpc("unread_notifications");
  return error ? 0 : (data ?? 0);
}

/** Marks everything up to now read. */
export async function markNoticesRead(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return;
  const { error } = await client.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", auth.user.id).is("read_at", null);
  if (error) throw error;
}

/**
 * How a notice reads, from the book's date as it stands now: one that has moved
 * since says so. `update` is set when it opens an author's update, else it opens the book.
 */
export function describeNotice(n: Notice, now = new Date()): { kicker: string; title: string; line: string; update: { authorId: string; id: string } | null } {
  if (n.kind === "author_update") {
    const text = n.announcement_text ?? "";
    return {
      kicker: `${n.author_name} · ${announcementLabel(n.announcement_kind ?? "update")}`,
      title: n.announcement_title ?? text,
      line: n.announcement_title ? text : "",
      update: { authorId: n.author_id, id: n.announcement_id },
    };
  }
  const book = { release_date: n.release_date, release_confirmed: n.release_confirmed };
  const out = n.release_date ? `${n.release_confirmed ? "Out" : "Due out"} ${formatDay(n.release_date)}` : "Date to be announced";
  return {
    kicker:
      n.kind === "release_reminder" ? "You asked us to tell you" : `${n.kind === "upcoming_book" ? "On its way from" : "New from"} ${n.author_name}`,
    title: n.work_title,
    line: comingLabel(book, now) ?? out,
    update: null,
  };
}

/** What a reader can choose to hear about, in the order it's shown. */
export const NOTICE_SETTINGS = [
  {
    key: "notify_author_updates",
    where: "inbox",
    label: "Updates from authors you follow",
    hint: "What they post themselves: cover reveals, events, how the next book’s going. Once a day from each at most.",
  },
  {
    key: "notify_author_releases",
    where: "inbox",
    label: "New books from authors you follow",
    hint: "When one has a book on the way, and the day it’s out.",
  },
  {
    key: "email_reminders",
    where: "email",
    label: "Release reminders",
    hint: "An email on the day, for the books you’ve asked us about. They’re in your inbox here either way.",
  },
  {
    key: "email_author_news",
    where: "email",
    label: "News from authors you follow",
    hint: "What’s new in your inbox, by email as well. One a day at most, and only when there’s something to say.",
  },
] as const;

export type NoticeSetting = (typeof NOTICE_SETTINGS)[number]["key"];
export type EmailSettings = Record<NoticeSetting | "monthly_picks", boolean>;

/** What the signed-in reader gets, and how. Everyone has a row from sign-up; without one, the defaults. */
export async function getEmailSettings(client: BooksydeClient, userId: string): Promise<EmailSettings> {
  const { data, error } = await client
    .from("email_preferences")
    .select("monthly_picks, notify_author_updates, notify_author_releases, email_author_news, email_reminders")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ?? { monthly_picks: true, notify_author_updates: true, notify_author_releases: true, email_author_news: false, email_reminders: true };
}

export async function setEmailSettings(client: BooksydeClient, userId: string, settings: Partial<EmailSettings>) {
  const { error } = await client.from("email_preferences").update(settings).eq("user_id", userId);
  if (error) throw error;
}

/* ───────────── Release reminders ───────────── */

/** Whether the signed-in reader has asked to be told when this book is out; null when signed out. */
export async function getReminder(client: BooksydeClient, workId: string): Promise<boolean | null> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await client.from("release_reminders").select("work_id").match({ user_id: auth.user.id, work_id: workId }).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** Asks to be told, or not to be. It follows the book's date if that moves. */
export async function setReminder(client: BooksydeClient, workId: string, on: boolean) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const row = { user_id: auth.user.id, work_id: workId };
  const { error } = await (on
    ? client.from("release_reminders").upsert(row, { onConflict: "user_id,work_id", ignoreDuplicates: true })
    : client.from("release_reminders").delete().match(row));
  if (error) throw error;
}

/** Books still to come that the signed-in reader has asked about, soonest first. */
export async function getMyReminders(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("release_reminders")
    .select("works!inner ( id, title, cover_url, cover_color, release_date, release_confirmed, work_contributors ( role, position, authors ( name ) ) )")
    .eq("user_id", auth.user.id)
    .gt("works.release_date", new Date().toISOString().slice(0, 10))
    .limit(200);
  if (error) throw error;
  return (data ?? [])
    .map(({ works: { work_contributors, ...w } }) => ({
      ...w,
      author_name:
        work_contributors
          .filter((c) => c.role === "author" && c.authors)
          .sort((a, b) => a.position - b.position)
          .map((c) => c.authors!.name)
          .join(" & ") || "",
    }))
    .sort((a, b) => a.release_date!.localeCompare(b.release_date!));
}

export type Reminder = Awaited<ReturnType<typeof getMyReminders>>[number];
