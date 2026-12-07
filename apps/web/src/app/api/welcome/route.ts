import { after } from "next/server";
import { userIdForAccessToken } from "@/lib/account-deletion";
import { canSendWelcome, welcomeQuietly } from "@/lib/welcome";

/*
 * POST with `Authorization: Bearer <supabase access token>` → 202
 * The iPhone app calls this right after a new reader joins, so the welcome
 * letter (lib/welcome.ts) arrives at once rather than with the daily sweep.
 * Who to welcome comes only from the token, and each reader is welcomed at
 * most once, so calling it again does nothing.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  if (!canSendWelcome) return Response.json({ error: "Email is not set up" }, { status: 503, headers: cors });
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const userId = await userIdForAccessToken(token);
  if (!userId) return Response.json({ error: "Sign in again" }, { status: 401, headers: cors });
  after(() => welcomeQuietly(userId));
  return Response.json({ queued: true }, { status: 202, headers: cors });
}
