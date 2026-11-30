import { canDeleteAccounts, deleteAccount, userIdForAccessToken } from "@/lib/account-deletion";

/*
 * DELETE with `Authorization: Bearer <supabase access token>` → { "deleted": true }
 * The mobile app's "Delete my account". Permanently removes the signed-in
 * reader and everything they made; the app signs out afterwards. Who to
 * delete comes only from the token, never from the request.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function DELETE(request: Request) {
  if (!canDeleteAccounts) return Response.json({ error: "SUPABASE_SECRET_KEY is not set" }, { status: 503, headers: cors });

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const userId = await userIdForAccessToken(token);
  if (!userId) return Response.json({ error: "Sign in again, then try once more." }, { status: 401, headers: cors });

  try {
    await deleteAccount(userId);
    return Response.json({ deleted: true }, { headers: cors });
  } catch (e) {
    console.error("Account deletion failed", userId, e);
    return Response.json({ error: "Deletion failed" }, { status: 500, headers: cors });
  }
}
