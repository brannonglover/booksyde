import { searchWiderStacks } from "@/lib/catalog";

/*
 * GET ?q=the+women → { "books": WiderStacksBook[] | null }
 * Books beyond our own shelves for the mobile app's search: Open Library's, and
 * Google Books' when Open Library doesn't have the one named (that needs the
 * server's key). Null when neither can be reached.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 200) return Response.json({ books: [] }, { headers: cors });
  return Response.json({ books: await searchWiderStacks(q) }, { headers: cors });
}
