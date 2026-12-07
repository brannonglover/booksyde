/*
 * A portrait for an author Open Library has no photo of, from Wikimedia
 * Commons by way of Wikidata (no key needed).
 *
 * Wikidata's item for the author is found by their Open Library ID when it
 * records one, and otherwise by exact name, but only when exactly one person
 * of that name is a writer, so a namesake's photo never ends up on the page.
 * Open Library often files one author twice; when Wikidata names the other
 * record, it's taken as the same person only if the two share a book.
 * The photo is the item's image, or failing that the lead photo of its
 * English Wikipedia article, when that one is freely licensed too.
 * Commons photos are freely licensed but most need crediting (CC BY, CC BY-SA),
 * so each comes with the photographer, the licence and the file's Commons page.
 *
 * Uses Wikidata's search and entity APIs rather than its query service, which
 * times out on a lookup by name.
 */

import { titleKey } from "@booksyde/shared";

const WIKIDATA = "https://www.wikidata.org/w/api.php";
const WIKIPEDIA = "https://en.wikipedia.org/w/api.php";
const OPEN_LIBRARY = "https://openlibrary.org";
const COMMONS = "https://commons.wikimedia.org/w/api.php";
const init = { headers: { "User-Agent": "Booksyde/1.0 (https://www.booksyde.co)" }, cache: "no-store" as const };
/** Wide enough for the author page's 192px circle on a 2x screen; a size Commons keeps ready. */
const WIDTH = 500;

/** Occupations that make someone the author we mean (Wikidata IDs). */
const WRITERS = new Set([
  "Q36180", // writer
  "Q6625963", // novelist
  "Q482980", // author
  "Q4853732", // children's writer
  "Q49757", // poet
  "Q18844224", // science fiction writer
  "Q1930187", // journalist
  "Q28389", // screenwriter
  "Q11774202", // essayist
  "Q15949613", // short story writer
  "Q214917", // playwright
  "Q12144794", // prose writer
]);
const HUMAN = "Q5";
/** Licences that let us show the photo: public domain, CC0, CC BY and CC BY-SA (by Commons' licence codes). */
const FREE_LICENCE = /^(pd\b|cc0|cc-by-(sa-)?\d)/i;
/** Commons serves its images from these hosts only. */
const COMMONS_HOSTS = new Set(["upload.wikimedia.org", "thumb.wikimedia.org"]);

export type Portrait = { url: string; credit: string; creditUrl: string };

type Claim = { mainsnak: { datavalue?: { value: unknown } } };
type Entity = {
  id: string;
  labels?: Record<string, { value: string }>;
  aliases?: Record<string, { value: string }[]>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A JSON GET that waits and tries again (up to three times) when told to slow down. */
async function fetchJson<T>(url: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) }).catch((e: unknown) => {
      if (attempt >= 3) throw e;
      return null; // A dropped connection: try again.
    });
    if (!res) {
      await wait(5000 * 2 ** attempt);
      continue;
    }
    // Wikidata answers a burst with 429, sometimes with a 200 that isn't JSON.
    const busy = res.status === 429 || res.status === 503 || (res.ok && !res.headers.get("content-type")?.includes("json"));
    if (busy && attempt < 3) {
      const after = Number(res.headers.get("retry-after"));
      await wait(after > 0 ? Math.min(after, 60) * 1000 : 5000 * 2 ** attempt);
      continue;
    }
    if (!res.ok || busy) throw new Error(`${new URL(url).hostname} HTTP ${res.status}`);
    // Wikimedia APIs also report trouble as a 200 with an error body, rate limits included.
    const body = (await res.json()) as T & { error?: { code?: string; info?: string } };
    if (body.error) {
      if (/^(ratelimited|maxlag|internal_api_error)/.test(body.error.code ?? "") && attempt < 3) {
        await wait(5000 * 2 ** attempt);
        continue;
      }
      throw new Error(`${new URL(url).hostname}: ${body.error.code ?? "error"} ${body.error.info ?? ""}`.trim());
    }
    return body;
  }
}

const get = <T,>(base: string, params: Record<string, string>) =>
  fetchJson<T>(`${base}?${new URLSearchParams({ ...params, format: "json", formatversion: "2" })}`);

/** "J.K. Rowling" and "J. K. Rowling" are the same person. */
const nameKey = (name: string) => name.normalize("NFD").toLowerCase().replace(/[^\p{L}]/gu, "");

const values = (e: Entity, property: string) =>
  (e.claims?.[property] ?? []).map((c) => c.mainsnak.datavalue?.value).filter((v) => v !== undefined);
const itemIds = (e: Entity, property: string) => values(e, property).map((v) => (v as { id?: string }).id).filter(Boolean);

async function entities(ids: string[]) {
  if (!ids.length) return [];
  const body = await get<{ entities: Record<string, Entity> }>(WIKIDATA, {
    action: "wbgetentities",
    ids: ids.slice(0, 50).join("|"),
    props: "labels|aliases|claims|sitelinks",
    languages: "en",
    sitefilter: "enwiki",
  });
  return Object.values(body.entities);
}

/** Credits that name no one person. */
const PLACEHOLDER_NAME = /^(various|anonymous|anon\.?|unknown|n\/?a|staff|editors?|et al\.?|collective)\b/i;

/** Whether a name says enough to find its owner by name alone: two words or more, and not a stand-in. */
export function trustedByName(name: string) {
  const words = name.replace(/\([^)]*\)/g, " ").trim().split(/\s+/).filter((w) => /\p{L}/u.test(w));
  return words.length >= 2 && !PLACEHOLDER_NAME.test(name.trim());
}

/** The Wikidata item for an author, or null if there's none we can be sure of. */
async function findAuthor(name: string, openLibraryId: string | null): Promise<Entity | null> {
  if (openLibraryId) {
    const byOl = await get<{ query: { search: { title: string }[] } }>(WIKIDATA, {
      action: "query",
      list: "search",
      srsearch: `haswbstatement:P648=${openLibraryId}`,
      srlimit: "2",
    });
    const hits = byOl.query.search.map((s) => s.title);
    // Two items claiming one Open Library author is a mess we stay out of.
    // And the item has to be a person: an organisation's "image" is its building or logo.
    if (hits.length === 1) {
      const [item] = await entities(hits);
      return item && itemIds(item, "P31").includes(HUMAN) ? item : null;
    }
  }

  // By name alone only for a full name: "Various", "Anonymous" or "Atticus" matches whoever Wikidata knows by it.
  if (!trustedByName(name)) return null;

  const found = await get<{ search: { id: string }[] }>(WIKIDATA, {
    action: "wbsearchentities",
    search: name,
    language: "en",
    type: "item",
    limit: "10",
  });
  const key = nameKey(name);
  const writers = (await entities(found.search.map((s) => s.id))).filter((e) => {
    const names = [e.labels?.en?.value, ...(e.aliases?.en ?? []).map((a) => a.value)].filter(Boolean) as string[];
    if (!names.some((n) => nameKey(n) === key)) return false;
    return itemIds(e, "P31").includes(HUMAN) && itemIds(e, "P106").some((o) => WRITERS.has(o!));
  });
  if (writers.length !== 1) return null;
  // Wikidata ties them to a different Open Library author: a namesake, or the same person filed twice.
  const theirOl = values(writers[0], "P648") as string[];
  if (openLibraryId && theirOl.length && !theirOl.includes(openLibraryId)) {
    return (await shareABook(openLibraryId, theirOl)) ? writers[0] : null;
  }
  return writers[0];
}

/** The titles Open Library lists under an author record. */
async function olTitles(olid: string) {
  const body = await fetchJson<{ docs?: { title?: string }[] }>(
    `${OPEN_LIBRARY}/search.json?${new URLSearchParams({ q: `author_key:${olid}`, fields: "title", limit: "100" })}`,
  );
  return new Set((body.docs ?? []).flatMap((d) => (d.title ? [titleKey(d.title)] : [])).filter(Boolean));
}

/** Whether our Open Library author and one of Wikidata's have a book in common: then they're one person filed twice. */
async function shareABook(ours: string, theirs: string[]) {
  const mine = await olTitles(ours);
  if (!mine.size) return false;
  for (const olid of theirs.slice(0, 3)) {
    if ([...(await olTitles(olid))].some((t) => mine.has(t))) return true;
  }
  return false;
}

/** The lead image of the author's English Wikipedia article, when Wikipedia counts it as free. */
async function wikipediaImage(author: Entity) {
  const title = author.sitelinks?.enwiki?.title;
  if (!title) return undefined;
  const body = await get<{ query?: { pages?: { pageimage?: string }[] } }>(WIKIPEDIA, {
    action: "query",
    titles: title,
    prop: "pageimages",
    piprop: "name",
    pilicense: "free",
  });
  return body.query?.pages?.[0]?.pageimage;
}

/** Commons' credit fields are HTML ("<a href=…>DavidPMaynard</a>"); just the words. */
function plain(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Commons boilerplate that stands where a name should be, or alongside it. */
const BOILERPLATE = [
  /\bcopyright holder releases (this )?image\b/gi,
  /\b(see |details )?(below|above)\b/gi,
  /\bown work\b/gi,
  /\b(original )?uploader( was)?\b/gi,
  /\bat [a-z]{2,3}\.wikipedia\b/gi,
  /\bat English Wikipedia\b/gi,
  /\bsee the ticket in the permission field\b/gi,
  /\bUser:/g,
];

/**
 * The photographer's name from Commons' author field, which is free text:
 * "VES_Awards_89.jpg : Jeff Heusser derivative work: Ahonc" is Jeff Heusser,
 * "That Other Paper (see File:Ericschlosser.jpg ; cropped by Spinoziano )"
 * is That Other Paper. Empty when only boilerplate is left.
 */
export function photographer(text: string) {
  const cleaned = text
    // Some fields come double-escaped ("Cheese&amp;amp;Macaroni").
    .replace(/&amp;/g, "&")
    // Notes in brackets: "(see File:…)", "(cropped by …)", "(talk)".
    .replace(/\([^)]*\)?|\[[^\]]*\]?/g, " ")
    // File names, with or without "File:".
    .replace(/(\bFile:)?[^\s:;,]+\.(jpe?g|png|gif|tiff?|svg|webp)\b\s*:?/gi, " ")
    // A derivative's credit names its original first; that's the photographer.
    .split(/\b(derivative work|cropped|edited|retouched)( by)?\s*:?/i)[0];
  const name = BOILERPLATE.reduce((t, re) => t.replace(re, " "), cleaned)
    .replace(/\s+/g, " ")
    .replace(/\s+\./g, ".")
    // "Unknown author Unknown author": a name said twice.
    .replace(/^(.+?)[\s.,;]+\1\.?$/, "$1")
    .replace(/^[\s\-–—:;,.]+|[\s\-–—:;,]+$/g, "")
    .trim();
  return /\p{L}/u.test(name) ? name.slice(0, 80) : "";
}

type ImageInfo = {
  thumburl?: string;
  descriptionurl?: string;
  extmetadata?: Record<string, { value: string } | undefined>;
};

/** A Commons file as a portrait we may show, or null if it isn't freely licensed. */
async function commonsPortrait(file: string): Promise<Portrait | null> {
  const body = await get<{ query?: { pages?: { imageinfo?: ImageInfo[] }[] } }>(COMMONS, {
    action: "query",
    titles: `File:${file}`,
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: String(WIDTH),
  });
  const info = body.query?.pages?.[0]?.imageinfo?.[0];
  const meta = info?.extmetadata ?? {};
  const licence = meta.License?.value ?? "";
  if (!info?.thumburl || !info.descriptionurl || !FREE_LICENCE.test(licence)) return null;
  const url = new URL(info.thumburl);
  if (url.protocol !== "https:" || !COMMONS_HOSTS.has(url.hostname)) return null;
  url.search = "";
  const artist = photographer(plain(meta.Artist?.value ?? "")) || "Wikimedia Commons";
  const shortName = plain(meta.LicenseShortName?.value ?? "") || licence.toUpperCase();
  return { url: url.toString(), credit: `${artist}, ${shortName}`, creditUrl: info.descriptionurl };
}

/** A freely licensed portrait of the author from Wikimedia Commons, or null if there's none we can be sure is them. */
export async function findAuthorPortrait(name: string, openLibraryId: string | null): Promise<Portrait | null> {
  // "Various" is no one, whatever Wikidata files under its Open Library record.
  if (PLACEHOLDER_NAME.test(name.trim())) return null;
  const author = await findAuthor(name, openLibraryId);
  if (!author) return null;
  const file = (values(author, "P18")[0] as string | undefined) ?? (await wikipediaImage(author));
  // A Wikipedia-only file isn't on Commons, so commonsPortrait finds nothing and we show nothing.
  return file ? commonsPortrait(file) : null;
}
