import { canSeedMoods, seedMoods } from "@/lib/mood-seeding";

/*
 * GET → { checked, withMoods, moods, failed, stoppedBy, usage, byMood }: one
 * day's pass of the mood job (see mood-seeding.ts), which gives books added
 * since yesterday their starting moods. Vercel Cron calls this once a day
 * (see vercel.json) with "Authorization: Bearer $CRON_SECRET"; anything else
 * is turned away.
 */

// The job stops itself after four minutes; this is the platform's ceiling.
export const maxDuration = 300;

/** New books a day is usually a handful; this caps a day's spend if a big import lands. */
const DAILY_LIMIT = 400;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canSeedMoods) return Response.json({ error: "SUPABASE_SECRET_KEY is not set" }, { status: 503 });
  const result = await seedMoods({ apply: true, limit: DAILY_LIMIT, budgetMs: 240_000 });
  console.log("Moods:", JSON.stringify(result));
  return Response.json(result);
}
