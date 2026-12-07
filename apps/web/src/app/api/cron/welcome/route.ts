import { canSendWelcome, sendMissedWelcomes, sendWelcome } from "@/lib/welcome";

/*
 * GET → { sent, skipped, failed, remaining }: welcomes anyone who joined in
 * the last week without getting the welcome letter (see lib/welcome.ts), such
 * as readers who joined on an older version of the app. Vercel Cron calls it
 * daily (see vercel.json) with "Authorization: Bearer $CRON_SECRET".
 *
 * With the same header, by hand:
 *   ?to=<user id>  welcome one reader now (only if they haven't been)
 */

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canSendWelcome) return Response.json({ error: "SUPABASE_SECRET_KEY or RESEND_API_KEY is not set" }, { status: 503 });
  const to = new URL(request.url).searchParams.get("to");
  if (to) return Response.json(await sendWelcome(to));

  const result = await sendMissedWelcomes({ deadline: Date.now() + 240_000 });
  console.log("Welcome sweep:", JSON.stringify(result));
  return Response.json(result);
}
