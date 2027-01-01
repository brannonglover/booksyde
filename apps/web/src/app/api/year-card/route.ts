import { createBooksydeClient, getYearInBooks } from "@booksyde/shared";
import { hasSupabaseEnv, supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { yearCard } from "@/lib/year-card";

/*
 * GET /api/year-card?year=2026 → a PNG of the signed-in reader's year, to share.
 * The website sends its session cookie; the app sends `Authorization: Bearer
 * <supabase access token>`. Only ever the reader's own year, and never cached
 * anywhere shared: it goes public only when they post it.
 */

export const maxDuration = 30;

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!hasSupabaseEnv) return new Response("Not set up", { status: 503, headers });
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabase = token
    ? createBooksydeClient(supabaseUrl, supabaseKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : await createClient();
  const { data } = await supabase.auth.getUser(token);
  if (!data.user) return new Response("Sign in to see your year", { status: 401, headers });

  const thisYear = new Date().getUTCFullYear();
  const year = Number(new URL(request.url).searchParams.get("year") ?? thisYear);
  if (!Number.isInteger(year) || year < 1900 || year > thisYear) return new Response("Not a year we have", { status: 400, headers });

  try {
    const mine = await getYearInBooks(supabase, { userId: data.user.id, year, spines: 0, highlights: true });
    if (mine.books === 0) return new Response("Nothing finished that year", { status: 404, headers });
    return await yearCard(mine, headers);
  } catch (e) {
    console.error("[year-card] drawing failed", e);
    return new Response("We couldn’t draw that", { status: 502, headers });
  }
}
