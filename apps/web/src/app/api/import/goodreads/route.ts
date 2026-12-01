import { createBooksydeClient, goodreadsBatchSchema } from "@booksyde/shared";
import { importGoodreadsRows } from "@/lib/goodreads-batch";
import { canImportBooks } from "@/lib/open-library-import";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/*
 * POST { books, includeReviews } with `Authorization: Bearer <supabase access token>`
 *   → { rows: [{ outcome, workId }] }, one per book, in order.
 * The app's Goodreads import, one batch (GOODREADS_BATCH_SIZE rows) at a time;
 * the website does the same through a server action. Books are shelved for
 * whoever the token belongs to, never anyone named in the request.
 */

// A batch of brand-new books means Open Library, Google Books and cover checks for each.
export const maxDuration = 300;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!token) return Response.json({ error: "signed-out" }, { status: 401, headers: cors });

  const parsed = goodreadsBatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400, headers: cors });
  if (!canImportBooks) return Response.json({ error: "unavailable" }, { status: 503, headers: cors });

  // Signed in as the reader, so the shelving RPC files everything under them (and RLS applies as usual).
  const supabase = createBooksydeClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth.user) return Response.json({ error: "signed-out" }, { status: 401, headers: cors });

  const result = await importGoodreadsRows(supabase, auth.user.id, { ...parsed.data, platform: "app" });
  if (!result.ok) return Response.json({ error: result.error }, { status: 502, headers: cors });
  return Response.json({ rows: result.rows }, { headers: cors });
}
