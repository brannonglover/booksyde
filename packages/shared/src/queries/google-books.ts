import { isValidIsbn13, isbn10To13, normalizeIsbn } from "../utils/isbn";

/*
 * Google Books: publisher-supplied, flat front covers, looked up by ISBN.
 * Google gives anonymous callers no quota, so every call needs an API key
 * (Google Cloud console → enable the Books API → create an API key).
 */

const API = "https://www.googleapis.com/books/v1/volumes";

type ImageLinks = Partial<Record<"smallThumbnail" | "thumbnail" | "small" | "medium" | "large" | "extraLarge", string>>;

/** Largest first: the volume endpoint offers the big sizes, search results only thumbnails. */
const SIZES = ["extraLarge", "large", "medium", "small", "thumbnail"] as const;

/** Google's image URLs: force https and drop the fake page-curl it paints on thumbnails. */
function cleanImageUrl(url: string) {
  const u = new URL(url.replace(/^http:/, "https:"));
  u.searchParams.delete("edge");
  return u.toString();
}

/**
 * Front-cover URLs Google Books has for an ISBN, largest first (empty when it
 * has none). Throws on HTTP errors so callers can tell "no cover" from "no quota".
 */
export async function getGoogleBooksCovers(isbn: string, apiKey: string, init?: RequestInit): Promise<string[]> {
  const clean = normalizeIsbn(isbn);
  if (clean.length !== 10 && clean.length !== 13) return [];
  const key = encodeURIComponent(apiKey);

  const found = await fetch(`${API}?q=isbn:${clean}&maxResults=1&fields=items(id)&key=${key}`, init);
  if (!found.ok) throw new Error(`Google Books search failed (${found.status})`);
  const id = ((await found.json()) as { items?: { id: string }[] }).items?.[0]?.id;
  if (!id) return [];

  const volume = await fetch(`${API}/${encodeURIComponent(id)}?fields=volumeInfo/imageLinks&key=${key}`, init);
  if (!volume.ok) throw new Error(`Google Books volume failed (${volume.status})`);
  const links = ((await volume.json()) as { volumeInfo?: { imageLinks?: ImageLinks } }).volumeInfo?.imageLinks ?? {};
  const urls = [...new Set(SIZES.flatMap((size) => (links[size] ? [cleanImageUrl(links[size])] : [])))];
  // Many self-published books only get a 128px thumbnail, but Google will render the same
  // image larger (about 300×450) when asked with fife; offered first, the thumbnail after.
  if (!links.small && !links.medium && !links.large && !links.extraLarge && links.thumbnail) {
    const larger = new URL(cleanImageUrl(links.thumbnail));
    larger.searchParams.set("fife", "w800-h1200");
    urls.unshift(larger.toString());
  }
  return urls;
}

export type GoogleBooksRelease = {
  id: string;
  title: string;
  authors: string[];
  /** "2026-03-04"; volumes with only a year or month are left out. */
  publishedDate: string;
  isbn13: string | null;
  coverUrl: string | null;
};

type SearchVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    language?: string;
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: ImageLinks;
  };
};

/**
 * An author's English books with an exact publication date, for "new from your
 * authors": Google's 80 best matches, in no order of date. (Its orderBy=newest
 * ignores the author: James Patterson's "newest" were library catalogues.)
 * Every edition is its own volume, so expect repeats of a title; callers group them.
 */
export async function getGoogleBooksByAuthor(author: string, apiKey: string, init?: RequestInit): Promise<GoogleBooksRelease[]> {
  const page = async (startIndex: number) => {
    const params = new URLSearchParams({
      q: `inauthor:"${author.replace(/"/g, "")}"`,
      printType: "books",
      langRestrict: "en",
      startIndex: String(startIndex),
      maxResults: "40",
      fields: "items(id,volumeInfo(title,authors,publishedDate,language,industryIdentifiers,imageLinks))",
      key: apiKey,
    });
    const res = await fetch(`${API}?${params}`, init);
    if (!res.ok) throw new Error(`Google Books search failed (${res.status})`);
    return ((await res.json()) as { items?: SearchVolume[] }).items ?? [];
  };
  const items = await page(0);
  if (items.length === 40) items.push(...(await page(40)));
  return items.flatMap((item) => {
    const info = item.volumeInfo;
    if (!info?.title || !info.publishedDate || !/^\d{4}-\d{2}-\d{2}$/.test(info.publishedDate)) return [];
    if (info.language && info.language !== "en") return [];
    const isbn13 = info.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier ?? null;
    const image = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
    return [
      {
        id: item.id,
        title: info.title,
        authors: info.authors ?? [],
        publishedDate: info.publishedDate,
        isbn13,
        // Search results only offer thumbnails; zoom=1 is the largest Google serves at this URL.
        coverUrl: image ? cleanImageUrl(image) : null,
      },
    ];
  });
}

export type GoogleBook = {
  title: string;
  subtitle: string | null;
  authors: string[];
  description: string | null;
  /** "2026-11-18" when Google has the day; null otherwise. */
  publishedDate: string | null;
  year: number | null;
  pageCount: number | null;
};

/** What Google Books says about the book with this ISBN, for a page about a book Open Library doesn't have yet. Null when Google has no such volume. */
export async function getGoogleBookByIsbn(isbn: string, apiKey: string, init?: RequestInit): Promise<GoogleBook | null> {
  const clean = normalizeIsbn(isbn);
  if (clean.length !== 10 && clean.length !== 13) return null;
  const params = new URLSearchParams({
    q: `isbn:${clean}`,
    maxResults: "1",
    fields: "items(volumeInfo(title,subtitle,authors,description,publishedDate,pageCount))",
    key: apiKey,
  });
  const res = await fetch(`${API}?${params}`, init);
  if (!res.ok) throw new Error(`Google Books search failed (${res.status})`);
  const info = ((await res.json()) as {
    items?: { volumeInfo?: { title?: string; subtitle?: string; authors?: string[]; description?: string; publishedDate?: string; pageCount?: number } }[];
  }).items?.[0]?.volumeInfo;
  if (!info?.title) return null;
  const date = info.publishedDate ?? "";
  return {
    title: info.title,
    subtitle: info.subtitle ?? null,
    authors: info.authors ?? [],
    // Descriptions come as light HTML; the book page shows plain paragraphs.
    description: info.description ? info.description.replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim() : null,
    publishedDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    year: /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null,
    pageCount: info.pageCount && info.pageCount > 0 ? info.pageCount : null,
  };
}

export type GoogleBooksVolume = { title: string; authors: string[]; isbns: string[] };

/**
 * Up to `max` of an author's English volumes on Google Books, any date (every
 * edition is its own volume). Google takes its languages from publishers'
 * feeds, so this is how to tell an English book from a translation when Open
 * Library can't. Throws on HTTP errors so callers can tell "none" from "no quota".
 */
export async function getGoogleBooksEnglishVolumes(author: string, apiKey: string, init?: RequestInit, max = 120): Promise<GoogleBooksVolume[]> {
  const volumes: GoogleBooksVolume[] = [];
  for (let start = 0; start < max; start += 40) {
    const params = new URLSearchParams({
      q: `inauthor:"${author.replace(/"/g, "")}"`,
      printType: "books",
      langRestrict: "en",
      startIndex: String(start),
      maxResults: "40",
      fields: "items(volumeInfo(title,authors,language,industryIdentifiers))",
      key: apiKey,
    });
    const res = await fetch(`${API}?${params}`, init);
    if (!res.ok) throw new Error(`Google Books search failed (${res.status})`);
    const items = ((await res.json()) as { items?: SearchVolume[] }).items ?? [];
    for (const { volumeInfo: info } of items) {
      if (!info?.title || info.language !== "en") continue;
      const isbns = (info.industryIdentifiers ?? []).filter((i) => i.type === "ISBN_13").map((i) => i.identifier);
      volumes.push({ title: info.title, authors: info.authors ?? [], isbns });
    }
    if (items.length < 40) break;
  }
  return volumes;
}


/** A Google Books volume with enough to put it in the catalogue: for books Open Library doesn't have. */
export type GoogleBooksMatch = {
  id: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  description: string | null;
  publishedDate: string | null;
  year: number | null;
  pageCount: number | null;
  /** ISBN-13s, plus ISBN-10s converted. */
  isbns: string[];
  /** The thumbnail, asked for at about 800px (Google renders it larger when asked); null when it has none. */
  coverUrl: string | null;
  /** BISAC-like subject lines ("Fiction / Romance / Contemporary"). */
  categories: string[];
  language: string | null;
};

type FullVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    description?: string;
    publishedDate?: string;
    pageCount?: number;
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: ImageLinks;
    categories?: string[];
    language?: string;
    printType?: string;
  };
};

const plainDescription = (html: string) =>
  html.replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim() || null;

function toMatch(item: FullVolume): GoogleBooksMatch | null {
  const info = item.volumeInfo;
  if (!info?.title || (info.printType && info.printType !== "BOOK")) return null;
  const date = info.publishedDate ?? "";
  const isbns = new Set<string>();
  for (const { type, identifier } of info.industryIdentifiers ?? []) {
    if (type === "ISBN_13" && isValidIsbn13(identifier)) isbns.add(normalizeIsbn(identifier));
    if (type === "ISBN_10") {
      const converted = isbn10To13(identifier);
      if (converted) isbns.add(converted);
    }
  }
  const thumb = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
  let coverUrl: string | null = null;
  if (thumb) {
    const u = new URL(cleanImageUrl(thumb));
    u.searchParams.set("fife", "w800-h1200");
    coverUrl = u.toString();
  }
  return {
    id: item.id,
    title: info.title,
    subtitle: info.subtitle ?? null,
    authors: info.authors ?? [],
    description: info.description ? plainDescription(info.description) : null,
    publishedDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    year: /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null,
    pageCount: info.pageCount && info.pageCount > 0 ? info.pageCount : null,
    isbns: [...isbns],
    coverUrl,
    categories: info.categories ?? [],
    language: info.language ?? null,
  };
}

/**
 * Google Books volumes for an ISBN, for a title and author (`intitle:` and
 * `inauthor:` both have to hold), or for whatever a reader typed. Throws on HTTP errors, so callers can tell
 * "none" from "no quota" (429 or 403).
 */
export async function searchGoogleBooks(
  query: { isbn: string } | { title: string; author: string } | { text: string },
  apiKey: string,
  init?: RequestInit,
  limit = 5,
): Promise<GoogleBooksMatch[]> {
  const clean = (s: string) => s.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim();
  const q =
    "isbn" in query
      ? `isbn:${normalizeIsbn(query.isbn)}`
      : "text" in query
        ? clean(query.text)
        : `intitle:"${clean(query.title)}" inauthor:"${clean(query.author)}"`;
  const params = new URLSearchParams({
    q,
    printType: "books",
    maxResults: String(limit),
    fields:
      "items(id,volumeInfo(title,subtitle,authors,description,publishedDate,pageCount,industryIdentifiers,imageLinks,categories,language,printType))",
    key: apiKey,
  });
  const res = await fetch(`${API}?${params}`, init);
  if (!res.ok) throw new Error(`Google Books search failed (${res.status})`);
  const items = ((await res.json()) as { items?: FullVolume[] }).items ?? [];
  return items.map(toMatch).filter((v): v is GoogleBooksMatch => v !== null);
}

export const GOOGLE_BOOKS_VOLUME_ID = /^[\w-]{12}$/;

/** One Google Books volume by its id; null when Google has no such book. Throws on other HTTP errors. */
export async function getGoogleBooksVolume(id: string, apiKey: string, init?: RequestInit): Promise<GoogleBooksMatch | null> {
  if (!GOOGLE_BOOKS_VOLUME_ID.test(id)) return null;
  const res = await fetch(`${API}/${id}?key=${encodeURIComponent(apiKey)}`, init);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Google Books volume failed (${res.status})`);
  return toMatch((await res.json()) as FullVolume);
}
