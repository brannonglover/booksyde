import { holdInputSchema } from "@booksyde/shared";
import { after } from "next/server";
import { userIdForAccessToken } from "@/lib/account-deletion";
import { canPlaceHolds, checkHoldQuietly, placeHold } from "@/lib/holds";

/*
 * POST { title, author?, isbn? } with `Authorization: Bearer <supabase access token>`
 * → { id, duplicate }: the iPhone app's "Place a hold" (see lib/holds.ts).
 * Who it's for comes only from the token. We look once straight away, in the
 * background; the daily sweep does the rest. Cancelling goes straight to
 * Supabase (readers may delete their own holds).
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!canPlaceHolds) return Response.json({ error: "Holds aren’t set up yet." }, { status: 503, headers: cors });
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const userId = await userIdForAccessToken(token);
  if (!userId) return Response.json({ error: "Sign in to place a hold." }, { status: 401, headers: cors });

  const parsed = holdInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the details and try again." }, { status: 400, headers: cors });
  }
  try {
    const placed = await placeHold(userId, parsed.data);
    if (!placed.ok) return Response.json({ error: placed.error }, { status: 409, headers: cors });
    if (!placed.duplicate) after(() => checkHoldQuietly(placed.id));
    return Response.json({ id: placed.id, duplicate: placed.duplicate }, { headers: cors });
  } catch (e) {
    console.error("[holds] placing failed", e);
    return Response.json({ error: "We couldn’t place that hold. Try again in a moment." }, { status: 502, headers: cors });
  }
}
