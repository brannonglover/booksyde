import { canSendNotices, sendNotices } from "@/lib/notices";

/*
 * GET → { reminders, releases, upcoming, emailed, remaining, reports }: what
 * went into readers' inboxes today, and how many were written to (see
 * lib/notices.ts). Vercel Cron calls this once a day (see vercel.json) with
 * "Authorization: Bearer $CRON_SECRET"; anything else is turned away.
 */

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canSendNotices) return Response.json({ error: "SUPABASE_SECRET_KEY is not set" }, { status: 503 });
  const result = await sendNotices({ deadline: Date.now() + 240_000 });
  console.log("Notices:", JSON.stringify(result));
  return Response.json(result);
}
