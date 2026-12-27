import { tipAskSchema } from "@booksyde/shared";
import { userIdForAccessToken } from "@/lib/account-deletion";
import { createClient } from "@/lib/supabase/server";
import { askTip } from "@/lib/tip-of-tongue";

/*
 * POST { description, tags? } → { kind, suggestions }: "Ask the librarian", for the search
 * page and the iPhone app (see lib/tip-of-tongue.ts). The app sends
 * `Authorization: Bearer <supabase access token>`; the page has its session
 * cookie. Signed out, a description we've answered before still gets its
 * answer; a new one is a 401.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export const maxDuration = 90;

export async function POST(request: Request) {
  const parsed = tipAskSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Tell us a little more." }, { status: 400, headers: cors });
  }
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const userId = token ? await userIdForAccessToken(token) : await sessionUserId();
  const result = await askTip(userId, parsed.data.description, parsed.data.tags);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status, headers: cors });
  return Response.json({ kind: result.kind, suggestions: result.suggestions }, { headers: cors });
}

async function sessionUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
