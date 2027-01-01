/*
 * "We found your book": writes to a signed-in reader whose search came up
 * empty, once the book is in the catalogue. You pick each match; nothing is
 * sent on its own.
 *
 *   npm run found                                 # list the empty searches that find something now
 *   npm run found -- --send=12                    # preview the email for search 12, about its first match
 *   npm run found -- --send=12 --work=<work id>   # ... about another book
 *   npm run found -- --send=12 --to=me@example.com # send the preview to yourself; the reader gets nothing
 *   npm run found -- --send=12 --apply            # send it to the reader
 *   npm run found -- --send=12 --note             # check a note for the app's home screen instead of an email
 *   npm run found -- --send=12 --note --apply     # ... and post it
 *   npm run found -- --dismiss=12                 # not a book: stop listing it
 *
 * A note needs no email address and suits readers who turned our letters off,
 * but only shows in the iPhone app, from the version after 1.15.0.
 *
 * Skipped: books already on the reader's shelves, and books we've already
 * told them about. Readers who turned our letters off can only have a note. The search is marked
 * as answered before the email goes, and handed back if sending fails.
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and (to send)
 * RESEND_API_KEY from apps/web/.env.local, like send-announcement.mts.
 */
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type CatalogBook, createBooksydeClient, searchCatalog } from "@booksyde/shared";
import { renderBookFound } from "../src/lib/hold-email";
import { SUPPORT_EMAIL, siteUrl } from "../src/lib/site";

/** Older than this, a note about a search would only puzzle the reader. */
const MAX_AGE_DAYS = 90;
/** A book added this soon after the search was probably added by the reader, from the search page. */
const SELF_ADDED_MINUTES = 15;

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const known = /^--(send|work|to|dismiss)=.+$|^--(apply|note)$/;
const unknown = args.find((a) => !known.test(a));
if (unknown) throw new Error(`Don't know ${unknown}. See the top of apps/web/scripts/found-books.mts.`);
const apply = args.includes("--apply");
const to = option("to");
const note = args.includes("--note");
if (note && to) throw new Error("--to is a test email; a note has nowhere to send one.");
if (apply && to) throw new Error("--to is a test send and --apply is the real one: pick one.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const resendKey = process.env.RESEND_API_KEY;
const from = process.env.HOLDS_FROM || process.env.WELCOME_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (apps/web/.env.local).");
if ((apply || to) && !resendKey) throw new Error("Set RESEND_API_KEY (it's in Vercel's environment variables).");

const db = createBooksydeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

type Miss = { id: number; user_id: string; query: string; times: number; last_at: string };

const authorsOf = (book: CatalogBook) =>
  [...book.work_contributors]
    .filter((c) => c.role === "author")
    .sort((a, b) => a.position - b.position)
    .map((c) => c.authors.name)
    .join(" & ");

function searchId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new Error(`"${raw}" isn't a search number. Run npm run found to see them.`);
  return id;
}

/** Works not worth writing to this reader about: on a shelf already, or written about before. */
async function settledWorks(userId: string, workIds: string[]) {
  const [shelved, written] = await Promise.all([
    db.from("user_books").select("work_id").eq("user_id", userId).in("work_id", workIds),
    db.from("search_misses").select("work_id").eq("user_id", userId).in("work_id", workIds).not("notified_at", "is", null),
  ]);
  if (shelved.error) throw shelved.error;
  if (written.error) throw written.error;
  return new Set([...shelved.data, ...written.data].map((r) => r.work_id));
}

async function wantsLetters(userId: string) {
  const { data, error } = await db.from("email_preferences").select("monthly_picks, unsubscribe_token").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data?.monthly_picks ? data.unsubscribe_token : null;
}

async function list() {
  const since = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();
  const { data: misses, error } = await db
    .from("search_misses")
    .select("id, user_id, query, times, last_at")
    .is("notified_at", null)
    .is("dismissed_at", null)
    .gte("last_at", since)
    .order("last_at", { ascending: false })
    .limit(500);
  if (error) throw error;

  const missing: Miss[] = [];
  let ready = 0;
  let skipped = 0;
  for (const miss of misses) {
    const books = await searchCatalog(db, { q: miss.query, limit: 3 });
    if (!books.length) {
      missing.push(miss);
      continue;
    }
    const ids = books.map((b) => b.id);
    const [settled, token, added] = await Promise.all([
      settledWorks(miss.user_id, ids),
      wantsLetters(miss.user_id),
      db.from("works").select("id, created_at").in("id", ids),
    ]);
    if (added.error) throw added.error;
    const open = books.filter((b) => !settled.has(b.id));
    // The first match is the likely one: if they have it, they have what they came for.
    if (settled.has(books[0].id) || !open.length) {
      skipped += 1;
      continue;
    }
    ready += 1;
    console.log(`#${miss.id}  "${miss.query}"  ${miss.times}×, last ${miss.last_at.slice(0, 10)}, reader ${miss.user_id.slice(0, 8)}${token ? "" : "  (letters off: --note only)"}`);
    for (const book of open) {
      const created = added.data.find((w) => w.id === book.id)?.created_at;
      const minutes = created ? (Date.parse(created) - Date.parse(miss.last_at)) / 60_000 : null;
      const note =
        minutes === null
          ? ""
          : minutes < 0
            ? "  (was here when they searched)"
            : minutes < SELF_ADDED_MINUTES
              ? "  (added minutes after: maybe by them)"
              : `  (added ${created!.slice(0, 10)})`;
      console.log(`      ${book.title} by ${authorsOf(book) || "unknown"}  ${book.id}${note}`);
    }
  }
  if (missing.length) {
    console.log(`\nStill nothing for:`);
    for (const m of missing) console.log(`#${m.id}  "${m.query}"  ${m.times}×, last ${m.last_at.slice(0, 10)}`);
  }
  console.log(`\n${ready} to look at, ${missing.length} still missing, ${skipped} skipped (on their shelf or already told).`);
  if (ready) console.log("Preview one with: npm run found -- --send=<number>");
}

async function dismiss(id: number) {
  const { data, error } = await db
    .from("search_misses")
    .update({ dismissed_at: new Date().toISOString() })
    .eq("id", id)
    .is("notified_at", null)
    .select("query");
  if (error) throw error;
  if (!data.length) throw new Error(`No open search #${id}.`);
  console.log(`Dismissed #${id} "${data[0].query}".`);
}

/** First name only; a generated username ("reader_3f9a…") is no way to greet anyone. */
function nameFor(profile: { display_name: string | null; username: string } | null) {
  const first = profile?.display_name?.trim().split(/\s+/)[0];
  if (first) return first;
  return !profile || profile.username.startsWith("reader_") ? null : profile.username;
}

/** Marks a search as answered, so it's only ever answered once. */
async function claim(id: number, workId: string, toldBy: "email" | "note") {
  const { data, error } = await db
    .from("search_misses")
    .update({ work_id: workId, notified_at: new Date().toISOString(), told_by: toldBy })
    .eq("id", id)
    .is("notified_at", null)
    .select("id");
  if (error) throw error;
  if (!data.length) throw new Error(`#${id} was just answered by another run.`);
}

async function send(id: number) {
  const { data: miss, error } = await db
    .from("search_misses")
    .select("id, user_id, query, notified_at, dismissed_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!miss) throw new Error(`No search #${id}.`);
  if (miss.notified_at) throw new Error(`#${id} was answered on ${miss.notified_at.slice(0, 10)}. We only write once.`);
  if (miss.dismissed_at) throw new Error(`#${id} was dismissed.`);

  const workId = option("work") ?? (await searchCatalog(db, { q: miss.query, limit: 1 }))[0]?.id;
  if (!workId) throw new Error(`"${miss.query}" still finds nothing. Add the book, or name it with --work=<work id>.`);

  const [work, profile, auth, token, settled] = await Promise.all([
    db.from("works").select("title, cover_url, work_contributors ( position, role, authors ( name ) )").eq("id", workId).maybeSingle(),
    db.from("profiles").select("display_name, username").eq("id", miss.user_id).maybeSingle(),
    db.auth.admin.getUserById(miss.user_id),
    wantsLetters(miss.user_id),
    settledWorks(miss.user_id, [workId]),
  ]);
  for (const r of [work, profile, auth]) if (r.error) throw r.error;
  if (!work.data) throw new Error(`No book ${workId}.`);
  if (settled.has(workId)) throw new Error("That book is on their shelf already, or we've written to them about it.");
  if (note) {
    console.log(`#${id} "${miss.query}" → ${work.data.title}, as a note on their home screen in the app`);
    if (!apply) {
      console.log("Nothing posted. Add --apply to post it.");
      return;
    }
    await claim(id, workId, "note");
    console.log("Posted. They'll see it when they next open the app, if it's a version that shows notes.");
    return;
  }

  if (!token) throw new Error("This reader has turned our letters off. Try --note.");
  const user = auth.data.user;
  const banned = user?.banned_until && Date.parse(user.banned_until) > Date.now();
  if (!user?.email || !user.email_confirmed_at || user.is_anonymous || banned) throw new Error("This reader has no confirmed email address.");

  const oneClickUrl = `${siteUrl}/api/email/unsubscribe?token=${token}`;
  const { subject, html, text } = renderBookFound({
    name: nameFor(profile.data),
    query: miss.query,
    title: work.data.title,
    author:
      [...work.data.work_contributors]
        .filter((c) => c.role === "author")
        .sort((a, b) => a.position - b.position)
        .map((c) => c.authors?.name)
        .filter(Boolean)
        .join(" & ") || null,
    coverUrl: work.data.cover_url,
    bookUrl: `${siteUrl}/books/${workId}`,
    siteUrl,
    // A test copy mustn't be able to turn the reader's letters off.
    unsubscribeUrl: to ? `${siteUrl}/unsubscribe` : `${siteUrl}/unsubscribe?token=${token}`,
  });
  const preview = join(tmpdir(), `found-${id}.html`);
  writeFileSync(preview, html);
  console.log(`#${id} "${miss.query}" → ${work.data.title}\nSubject: ${subject}\nPreview: ${preview}`);

  const deliver = async (address: string, idempotencyKey: string) => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        from,
        to: [address],
        reply_to: SUPPORT_EMAIL,
        subject,
        html,
        text,
        ...(to ? {} : { headers: { "List-Unsubscribe": `<${oneClickUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  };

  if (to) {
    await deliver(to, `found-${id}-test-${Date.now()}`);
    console.log("Test sent. The reader got nothing.");
    return;
  }
  if (!apply) {
    console.log("Nothing sent. Add --apply to send it to the reader.");
    return;
  }

  // Claim it first, so two runs can't both send.
  await claim(id, workId, "email");
  try {
    await deliver(user.email, `found-${id}-${workId}`);
  } catch (e) {
    await db.from("search_misses").update({ work_id: null, notified_at: null }).eq("id", id);
    throw e;
  }
  console.log("Sent.");
}

const sendId = option("send");
const dismissId = option("dismiss");
if (sendId) await send(searchId(sendId));
else if (dismissId) await dismiss(searchId(dismissId));
else if (args.length) throw new Error("--apply, --note, --to and --work go with --send=<number>.");
else await list();
