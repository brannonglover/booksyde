/*
 * GET /api/cover?url=<cover image URL> → the image
 * The iPhone app loads book covers through here instead of straight from
 * Open Library, which takes 1–2 seconds per cover even for a thumbnail.
 * The response is cached on Vercel's network for a year, so each cover is
 * fetched from Open Library once and then comes from a server near the
 * reader for everyone. (The website uses next/image for the same job; this
 * avoids its monthly image limit and does no resizing.)
 *
 * Only the cover hosts next.config.ts already trusts, and our own cover storage, are fetched, so this
 * can't be used to relay arbitrary URLs.
 */

/** Our own storage, for covers authors sent us (see app/admin/books/actions.ts). */
const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const ALLOWED: { host: string; path?: string }[] = [
  ...(storage ? [{ host: new URL(storage).hostname, path: "/storage/v1/object/public/catalog-covers/" }] : []),
  { host: "covers.openlibrary.org" },
  { host: "books.google.com", path: "/books/" },
  { host: "books.googleusercontent.com" },
  { host: "m.media-amazon.com", path: "/images/" },
  { host: "static01.nyt.com", path: "/bestsellers/images/" },
  { host: "storage.googleapis.com", path: "/du-prd/books/images/" },
  { host: "upload.wikimedia.org", path: "/wikipedia/commons/" },
];

function allowed(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return ALLOWED.some((a) => a.host === url.hostname && (!a.path || url.pathname.startsWith(a.path))) ? url : null;
  } catch {
    return null;
  }
}

// Failures are cached briefly, so a slow moment at Open Library doesn't stick for a year.
const brief = { "Cache-Control": "public, max-age=60, s-maxage=300" };

export async function GET(request: Request) {
  const url = allowed(new URL(request.url).searchParams.get("url"));
  if (!url) return new Response("Not a cover we serve", { status: 400 });
  // Without this Open Library answers a missing cover with a blank 1px image; a 404 lets the app show its typeset cover.
  if (url.hostname === "covers.openlibrary.org") url.searchParams.set("default", "false");

  let upstream: Response;
  try {
    upstream = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "follow" });
  } catch {
    return new Response("The cover took too long", { status: 504, headers: brief });
  }
  const type = upstream.headers.get("content-type") ?? "";
  // A book with no cover stays coverless for a while; anything else may be a passing hiccup.
  if (upstream.status === 404) {
    return new Response("No cover", { status: 404, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
  }
  if (!upstream.ok || !type.startsWith("image/")) return new Response("No cover", { status: 502, headers: brief });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      // A cover at a given URL never changes.
      "Cache-Control": "public, max-age=604800, s-maxage=31536000, immutable",
    },
  });
}
