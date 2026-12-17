import { tipAskSchema } from "@booksyde/shared";
import { userIdForAccessToken } from "@/lib/account-deletion";
import { askTip } from "@/lib/tip-of-tongue";

/*
 * POST { description } with `Authorization: Bearer <supabase access token>`
 * → { suggestions }: the iPhone app's "Tip of my tongue" (see lib/tip-of-tongue.ts).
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
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const userId = await userIdForAccessToken(token);
  if (!userId) return Response.json({ error: "Sign in to ask." }, { status: 401, headers: cors });

  const parsed = tipAskSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Tell us a little more." }, { status: 400, headers: cors });
  }
  const result = await askTip(userId, parsed.data.description);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status, headers: cors });
  return Response.json({ suggestions: result.suggestions }, { headers: cors });
}
