import { revalidateTag } from "next/cache";
import { importGoogleBooksId } from "@/lib/google-books-import";
import { importOpenLibraryWork } from "@/lib/open-library-import";

/*
 * POST { "olid": "OL38495W" } or { "googleId": "zyTCAlFPjgYC" } → { "id": "<booksyde work id>" }
 * The mobile app's "add to the catalogue". Only an Open Library or Google
 * Books id comes in; everything stored is fetched from there on the server.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { olid?: unknown; googleId?: unknown } | null;
  const olid = typeof body?.olid === "string" ? body.olid : "";
  const googleId = typeof body?.googleId === "string" ? body.googleId : "";
  try {
    const id = googleId ? await importGoogleBooksId(googleId) : await importOpenLibraryWork(olid);
    if (!id) return Response.json({ error: googleId ? "Not found on Google Books" : "Not found on Open Library" }, { status: 404, headers: cors });
    revalidateTag("catalog-search", { expire: 0 });
    revalidateTag("catalog-drawers", { expire: 0 });
    // A home-page pick that was a search can now open the book itself.
    revalidateTag("featured", { expire: 0 });
    revalidateTag("season-picks", { expire: 0 });
    return Response.json({ id }, { headers: cors });
  } catch (e) {
    console.error("Adding a book failed", googleId || olid, e);
    return Response.json({ error: "Import failed" }, { status: 502, headers: cors });
  }
}
