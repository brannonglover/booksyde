import "server-only";

import { describeNotice, type Notice } from "@booksyde/shared";
import type { Database } from "@booksyde/types";
import { createHash } from "node:crypto";
import { adminClient, canBuildMonthlyPicks, canSendMonthlyPicks, type Email, nameFor, sendBatch } from "./monthly-picks";
import { renderNotices } from "./notice-email";
import { siteUrl, SUPPORT_EMAIL } from "./site";

/*
 * The daily notices job (run by /api/cron/notices, after the news job has
 * brought the catalogue's dates up to date):
 *
 * - send_due_notices() fills inboxes: books out today that readers asked about
 *   or whose author they follow, and followed authors' newly announced books.
 * - Whatever each reader also wants by email goes in one letter. A notice is
 *   marked once its letter is accepted, and the batch carries an idempotency
 *   key, so a run that stops half way doesn't write to anyone twice.
 * - We hear if readers' reports are waiting.
 */

export const canSendNotices = canBuildMonthlyPicks;
const canEmail = canSendMonthlyPicks;

/** Readers per batch (Resend's batch endpoint takes up to 100). */
const BATCH = 50;

type Unsent = Database["public"]["Functions"]["unsent_notices"]["Returns"][number];

export function noticeEmail(rows: Unsent[]): Email {
  const token = rows[0].unsubscribe_token;
  const items = rows.map((r) => {
    // The inbox's own wording; what it doesn't use (covers, read marks) isn't fetched for email.
    const { kicker, title, line, update } = describeNotice(r as unknown as Notice);
    return {
      reminder: r.kind === "release_reminder",
      kicker,
      title,
      line,
      url: update ? `${siteUrl}/authors/${update.authorId}/updates?post=${update.id}` : `${siteUrl}/books/${r.work_id}`,
    };
  });
  const letter = renderNotices({
    name: nameFor(rows[0]),
    items,
    siteUrl,
    settingsUrl: `${siteUrl}/settings/email`,
    unsubscribeUrl: `${siteUrl}/unsubscribe?token=${token}&list=authors`,
  });
  return { to: rows[0].email, ...letter, unsubscribeUrl: `${siteUrl}/api/email/unsubscribe?token=${token}&list=authors` };
}

export type NoticesResult = { reminders: number; releases: number; upcoming: number; emailed: number; remaining: boolean; reports: number; error?: string };

export async function sendNotices({ deadline }: { deadline: number }): Promise<NoticesResult> {
  const db = adminClient();
  const { data: due, error } = await db.rpc("send_due_notices");
  if (error) throw error;
  const result: NoticesResult = { ...(due?.[0] ?? { reminders: 0, releases: 0, upcoming: 0 }), emailed: 0, remaining: false, reports: 0 };

  while (canEmail) {
    if (Date.now() > deadline) {
      result.remaining = true;
      break;
    }
    const { data: rows, error: unsentError } = await db.rpc("unsent_notices", { max_readers: BATCH });
    if (unsentError) throw unsentError;
    if (!rows?.length) break;
    const readers = new Map<string, Unsent[]>();
    for (const r of rows) readers.set(r.user_id, [...(readers.get(r.user_id) ?? []), r]);
    const ids = rows.map((r) => r.id);
    try {
      await sendBatch([...readers.values()].map(noticeEmail), `notices-${createHash("sha256").update(ids.join(",")).digest("hex")}`);
    } catch (e) {
      // Left unmarked, so tomorrow's run tries again.
      result.error = e instanceof Error ? e.message : String(e);
      result.remaining = true;
      break;
    }
    // Long lists of ids don't fit in one request's address.
    for (let i = 0; i < ids.length; i += 100) {
      const { error: markError } = await db.from("notifications").update({ emailed_at: new Date().toISOString() }).in("id", ids.slice(i, i + 100));
      if (markError) throw markError;
    }
    result.emailed += readers.size;
  }

  const { count } = await db.from("announcement_reports").select("announcement_id", { count: "exact", head: true }).is("resolved_at", null);
  result.reports = count ?? 0;
  if (result.reports && canEmail) {
    const url = `${siteUrl}/admin/updates`;
    const subject = `${result.reports} ${result.reports === 1 ? "report" : "reports"} about authors’ updates to look at`;
    await sendBatch(
      [{ to: SUPPORT_EMAIL, subject, html: `<p>Readers have reported authors’ updates.</p><p><a href="${url}">${url}</a></p>`, text: `Readers have reported authors’ updates.\n\n${url}`, unsubscribeUrl: `mailto:${SUPPORT_EMAIL}` }],
      `reports-${new Date().toISOString().slice(0, 10)}`,
    ).catch((e: unknown) => console.error("Notices: telling support failed", e));
  }
  return result;
}
