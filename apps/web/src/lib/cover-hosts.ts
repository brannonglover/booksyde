/** Our own storage, for covers authors sent us (see app/admin/books/actions.ts). */
const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** The cover hosts next.config.ts trusts, and our own cover storage: the only ones our server fetches images from. */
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

/** The address, if it's a cover we serve; otherwise null. */
export function trustedCoverUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return ALLOWED.some((a) => a.host === url.hostname && (!a.path || url.pathname.startsWith(a.path))) ? url : null;
  } catch {
    return null;
  }
}
