/*
 * Folds authors that are one person filed twice into a single row.
 *
 * Open Library often keeps several author records for one person (Robin
 * Sloan is OL7106874A and OL7925291A), and the importers mirrored each as its
 * own `authors` row: two author pages, two follower counts, two photos. Rows
 * whose names agree once punctuation, case and accents are set aside ("J.T."
 * and "J. T.") are candidates, and two of them count as one person when
 *
 *   1. one book credits both (Open Library lists the person twice on it), or
 *   2. Open Library has merged one record into the other (a redirect), or
 *   3. one Wikidata item names both Open Library records, or
 *   4. Open Library lists a book of the same title under both records
 *      (one of more than one word, or with a number: "1984" counts,
 *      "Mistress" doesn't), or
 *   5. you say so: --same=OL16582214A,OL16581550A (for a pair the sources
 *      can't show, such as one record holding only the Japanese originals),
 *
 * and never when their birth or death years disagree, or the name is a
 * placeholder ("Various", "Anonymous"). Checks 2–4 go to Open Library and
 * Wikidata, and are only made for pairs checks 1 and 5 don't settle.
 *
 * Of each set, the row that stays is the one with the most followers, then
 * a photo, then the most books, a bio, an Open Library id, and then the
 * oldest. merge_authors (migration 20261211000000) moves the others'
 * credits, follows and news onto it, fills its empty fields from theirs and
 * deletes them, one transaction per row.
 *
 *   npm run authors:merge                      # dry run: prints every set and what would stay
 *   npm run authors:merge -- --apply           # merges them
 *   npm run authors:merge -- --offline         # check 1 only, nothing fetched
 *   npm run authors:merge -- --name=sloan      # only names containing this
 *   npm run authors:merge -- --same=OL1A,OL2A  # these two are one person (repeatable)
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from apps/web/.env.local.
 * A dry run can make do with NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 */
import { createBooksydeClient, titleKey } from "@booksyde/shared";

const apply = process.argv.includes("--apply");
const offline = process.argv.includes("--offline");
const only = process.argv.find((a) => a.startsWith("--name="))?.split("=")[1]?.toLowerCase();
/** Pairs of Open Library ids vouched for on the command line. */
const vouched = process.argv
  .filter((a) => a.startsWith("--same="))
  .map((a) => a.slice("--same=".length).split(",").map((id) => id.trim()));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? (apply ? undefined : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (apps/web/.env.local).");

const db = createBooksydeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const init = { headers: { "User-Agent": "Booksyde/1.0 (https://www.booksyde.co)" } };

/** "J.K. Rowling", "J. K. Rowling" and "J.K. ROWLING" are the same name. */
const nameKey = (name: string) => name.normalize("NFD").toLowerCase().replace(/[^\p{L}]/gu, "");
/** Names that stand in for nobody in particular, so sharing one proves nothing. */
const PLACEHOLDER = /^(various|variousauthors|anonymous|anon|unknown|unknownauthor|editors?|staff|na|none)$/;

type Author = {
  id: string;
  name: string;
  open_library_id: string | null;
  photo_url: string | null;
  bio: string | null;
  birth_date: string | null;
  death_date: string | null;
  followers_count: number;
  created_at: string;
};

/** Every row a query pages through, 1,000 at a time (PostgREST's page size). */
async function all<T>(label: string, page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(`Couldn't read ${label}: ${JSON.stringify(error)}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

// ---------------------------------------------------------------------------
// Open Library and Wikidata

async function getJson<T>(href: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(href, init).catch(() => null);
    if (res?.ok) return (await res.json()) as T;
    if (res && res.status !== 429 && res.status < 500) return null;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  return null;
}

/** Where Open Library now files an author record: itself, or the record it was merged into. */
const resolved = new Map<string, Promise<string>>();
function resolveOl(olid: string) {
  if (!resolved.has(olid)) {
    resolved.set(
      olid,
      getJson<{ type?: { key?: string }; location?: string }>(`https://openlibrary.org/authors/${olid}.json`).then((a) =>
        a?.type?.key === "/type/redirect" && a.location ? (a.location.split("/").pop() ?? olid) : olid,
      ),
    );
  }
  return resolved.get(olid)!;
}

/** The titles Open Library lists under an author record, by titleKey. */
const titles = new Map<string, Promise<Map<string, string>>>();
function olTitles(olid: string) {
  if (!titles.has(olid)) {
    const q = new URLSearchParams({ q: `author_key:${olid}`, fields: "title", limit: "100" });
    titles.set(
      olid,
      getJson<{ docs?: { title?: string }[] }>(`https://openlibrary.org/search.json?${q}`).then(
        (body) => new Map((body?.docs ?? []).flatMap((d) => (d.title && titleKey(d.title) ? [[titleKey(d.title), d.title] as const] : []))),
      ),
    );
  }
  return titles.get(olid)!;
}

/** The Open Library ids on the Wikidata item that names this one, if exactly one does. */
const wikidata = new Map<string, Promise<string[]>>();
function wikidataOlIds(olid: string) {
  if (!wikidata.has(olid)) {
    wikidata.set(
      olid,
      (async () => {
        const q = new URLSearchParams({ action: "query", list: "search", srsearch: `haswbstatement:P648=${olid}`, srlimit: "2", format: "json" });
        const found = await getJson<{ query?: { search?: { title: string }[] } }>(`https://www.wikidata.org/w/api.php?${q}`);
        const hits = found?.query?.search ?? [];
        if (hits.length !== 1) return [];
        const e = new URLSearchParams({ action: "wbgetentities", ids: hits[0].title, props: "claims", format: "json" });
        const body = await getJson<{ entities?: Record<string, { claims?: Record<string, { mainsnak: { datavalue?: { value: unknown } } }[]> }> }>(
          `https://www.wikidata.org/w/api.php?${e}`,
        );
        const claims = Object.values(body?.entities ?? {})[0]?.claims?.P648 ?? [];
        return claims.map((c) => c.mainsnak.datavalue?.value).filter((v): v is string => typeof v === "string");
      })(),
    );
  }
  return wikidata.get(olid)!;
}

// ---------------------------------------------------------------------------
// Deciding

const year = (date: string | null) => date?.slice(0, 4) ?? null;
/** Birth or death years that disagree: namesakes, whatever else they share. */
function conflict(a: Author, b: Author) {
  const differ = (x: string | null, y: string | null) => x !== null && y !== null && x !== y;
  return differ(year(a.birth_date), year(b.birth_date)) || differ(year(a.death_date), year(b.death_date));
}

/** Why two candidate rows are one person, or null if nothing shows it. */
async function evidence(a: Author, b: Author, works: Map<string, Map<string, string>>): Promise<string | null> {
  const mine = works.get(a.id) ?? new Map<string, string>();
  for (const [workId, title] of works.get(b.id) ?? []) {
    if (mine.has(workId)) return `both credited on "${title}"`;
  }
  const ids = [a.open_library_id, b.open_library_id];
  if (vouched.some((pair) => ids.every((id) => id && pair.includes(id)))) return "vouched for with --same";
  if (offline || !a.open_library_id || !b.open_library_id) return null;
  const [ra, rb] = await Promise.all([resolveOl(a.open_library_id), resolveOl(b.open_library_id)]);
  if (ra === rb) return `Open Library merged ${a.open_library_id === ra ? b.open_library_id : a.open_library_id} into ${ra}`;
  const [wa, wb] = await Promise.all([wikidataOlIds(a.open_library_id), wikidataOlIds(b.open_library_id)]);
  if (wa.includes(b.open_library_id) || wb.includes(a.open_library_id)) return "one Wikidata item names both";
  const [ta, tb] = await Promise.all([olTitles(a.open_library_id), olTitles(b.open_library_id)]);
  // A one-word title ("Mistress") is too common to tell people apart; "1984" isn't.
  const telling = (title: string) => /\s|\d/.test(title.trim());
  const shared = [...ta].find(([t, title]) => tb.has(t) && telling(title));
  if (shared) return `Open Library lists "${shared[1]}" under both`;
  return null;
}

/** Best first: the row that stays. */
function rank(a: Author, b: Author, books: (id: string) => number) {
  return (
    b.followers_count - a.followers_count ||
    Number(Boolean(b.photo_url)) - Number(Boolean(a.photo_url)) ||
    books(b.id) - books(a.id) ||
    Number(Boolean(b.bio)) - Number(Boolean(a.bio)) ||
    Number(Boolean(b.open_library_id)) - Number(Boolean(a.open_library_id)) ||
    a.created_at.localeCompare(b.created_at)
  );
}

// ---------------------------------------------------------------------------

console.log(`${apply ? "Applying" : "Dry run"}: authors filed more than once${offline ? " (offline: shared books only)" : ""}\n`);

const authors = await all<Author>("authors", (from, to) =>
  db
    .from("authors")
    .select("id, name, open_library_id, photo_url, bio, birth_date, death_date, followers_count, created_at")
    .order("id")
    .range(from, to),
);
const credits = await all("work_contributors", (from, to) =>
  db.from("work_contributors").select("work_id, author_id, works ( title )").order("work_id").order("author_id").order("role").range(from, to),
);
/** author id → work id → title */
const works = new Map<string, Map<string, string>>();
for (const c of credits) {
  if (!works.has(c.author_id)) works.set(c.author_id, new Map());
  works.get(c.author_id)!.set(c.work_id, c.works?.title ?? "?");
}
const books = (id: string) => works.get(id)?.size ?? 0;

const groups = new Map<string, Author[]>();
for (const a of authors) {
  const k = nameKey(a.name);
  if (!k || (only && !a.name.toLowerCase().includes(only))) continue;
  groups.set(k, [...(groups.get(k) ?? []), a]);
}
const candidates = [...groups.entries()].filter(([, g]) => g.length > 1).sort(([a], [b]) => a.localeCompare(b));
console.log(`${authors.length.toLocaleString()} authors · ${candidates.length} names held by more than one row\n`);

const tally = { sets: 0, rows: 0, merged: 0, failed: 0, placeholder: 0, namesakes: 0, unproven: 0 };
const leftAlone: string[] = [];

for (const [k, group] of candidates) {
  if (PLACEHOLDER.test(k)) {
    tally.placeholder++;
    leftAlone.push(`${group[0].name} ×${group.length}: a placeholder name`);
    continue;
  }

  // Union rows pairwise on evidence, never joining sets that hold namesakes.
  const set = new Map(group.map((a) => [a.id, [a]]));
  const why = new Map<string, string>();
  for (let i = 0; i < group.length; i++) {
    for (let j = i + 1; j < group.length; j++) {
      const [a, b] = [group[i], group[j]];
      if (set.get(a.id) === set.get(b.id)) continue;
      const [sa, sb] = [set.get(a.id)!, set.get(b.id)!];
      if (sa.some((x) => sb.some((y) => conflict(x, y)))) continue;
      const reason = await evidence(a, b, works);
      if (!reason) continue;
      const joined = [...sa, ...sb];
      for (const x of joined) set.set(x.id, joined);
      why.set(`${a.id}|${b.id}`, reason);
    }
  }

  const sets = [...new Set(set.values())].filter((s) => s.length > 1);
  const merged = new Set(sets.flat().map((a) => a.id));
  const rest = group.filter((a) => !merged.has(a.id));
  if (rest.length && (sets.length || rest.length > 1)) {
    const namesakes = group.some((a, i) => group.some((b, j) => j > i && conflict(a, b)));
    if (namesakes) tally.namesakes++;
    else tally.unproven++;
    leftAlone.push(
      `${group[0].name}: ${rest.map((a) => `${a.open_library_id ?? "no OL id"} (${books(a.id)} book${books(a.id) === 1 ? "" : "s"}${a.birth_date ? `, b. ${year(a.birth_date)}` : ""})`).join(", ")} — ${namesakes ? "different birth or death years" : "nothing shows they're one person"}`,
    );
  }

  for (const s of sets) {
    const [keep, ...dupes] = [...s].sort((a, b) => rank(a, b, books));
    tally.sets++;
    tally.rows += dupes.length;
    const reasons = [...why.entries()].filter(([pair]) => s.some((a) => pair.includes(a.id))).map(([, r]) => r);
    console.log(`${keep.name}  —  ${[...new Set(reasons)].join("; ")}`);
    const describe = (a: Author) =>
      `${a.id.slice(0, 8)} ${(a.open_library_id ?? "no OL id").padEnd(12)} ${books(a.id)} book${books(a.id) === 1 ? "" : "s"}` +
      `${a.followers_count ? `, ${a.followers_count} followers` : ""}${a.photo_url ? ", photo" : ""}${a.bio ? ", bio" : ""}`;
    console.log(`  keep  ${describe(keep)}`);
    for (const d of dupes) {
      console.log(`  fold  ${describe(d)}`);
      if (!apply) continue;
      const { error } = await db.rpc("merge_authors", { p_keep: keep.id, p_dupe: d.id });
      if (error) {
        tally.failed++;
        console.error(`  ✗ ${error.message}`);
      } else tally.merged++;
    }
  }
}

if (leftAlone.length) {
  console.log(`\nLeft alone (${leftAlone.length}):`);
  for (const line of leftAlone) console.log(`  ${line}`);
}
console.log(
  `\n${tally.sets} people filed more than once: ${tally.rows} rows to fold in` +
    (apply ? ` · ${tally.merged} folded${tally.failed ? ` · ${tally.failed} failed` : ""}` : "") +
    ` · left alone: ${tally.namesakes} with namesakes, ${tally.unproven} unproven, ${tally.placeholder} placeholders`,
);
if (!apply && tally.sets) console.log("Dry run: re-run with --apply (and SUPABASE_SECRET_KEY) to merge these.");
