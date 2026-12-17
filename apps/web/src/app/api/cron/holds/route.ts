import { canPlaceHolds, sweepHolds } from "@/lib/holds";

/*
 * GET → { checked, filled, failed, lapsed, emailed, remaining }: looks again
 * for every open hold (see lib/holds.ts), lapses old ones and retries emails
 * that didn't go out. Vercel Cron calls it daily (see vercel.json) with
 * "Authorization: Bearer $CRON_SECRET".
 */

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canPlaceHolds) return Response.json({ error: "SUPABASE_SECRET_KEY is not set" }, { status: 503 });
  const result = await sweepHolds({ deadline: Date.now() + 240_000 });
  console.log("Hold sweep:", JSON.stringify(result));
  return Response.json(result);
}
