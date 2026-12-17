/*
 * Emails a one-off note (scripts/announcements/<name>.ts) to every reader:
 * confirmed, real (not anonymous), not banned accounts. Sent one at a time
 * through Resend, replies going to support.
 *
 *   npm run announce -- 2026-12-site-slowdown                     # dry run: counts readers, writes a preview, sends nothing
 *   npm run announce -- 2026-12-site-slowdown --to=me@example.com # sends just that address (try it on yourself first)
 *   npm run announce -- 2026-12-site-slowdown --apply             # sends every reader
 *   npm run announce -- 2026-12-site-slowdown --apply --from=<id> # carry on after that user id (ids are printed as it goes)
 *
 * Safe to rerun: each reader's send carries the Idempotency-Key
 * "<slug>-<user id>", and Resend drops a repeat within 24 hours. After that,
 * use --from to pick up where a run stopped.
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and RESEND_API_KEY from
 * apps/web/.env.local (RESEND_API_KEY is in Vercel's settings; add it there or
 * pass it inline: RESEND_API_KEY=re_… npm run announce -- …).
 */
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createBooksydeClient } from "@booksyde/shared";
import { renderAnnouncement, type Announcement } from "../src/lib/announcement-email";
import { SUPPORT_EMAIL, siteUrl } from "../src/lib/site";

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith("--"));
const apply = args.includes("--apply");
const to = args.find((a) => a.startsWith("--to="))?.split("=")[1];
const after = args.find((a) => a.startsWith("--from="))?.split("=")[1] ?? null;
if (!name) throw new Error("Name the announcement, e.g. npm run announce -- 2026-12-site-slowdown");

const { announcement } = (await import(`./announcements/${name}.ts`)) as { announcement: Announcement };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const resendKey = process.env.RESEND_API_KEY;
const from = process.env.ANNOUNCEMENT_FROM || process.env.WELCOME_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (apps/web/.env.local).");
if ((apply || to) && !resendKey) throw new Error("Set RESEND_API_KEY (it's in Vercel's environment variables).");

const db = createBooksydeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

type Reader = { id: string; email: string; name: string | null };

/** First name only; a generated username ("reader_3f9a…") is no way to greet anyone. */
function nameFor(profile: { display_name: string | null; username: string } | undefined): string | null {
  if (!profile) return null;
  const first = profile.display_name?.trim().split(/\s+/)[0];
  if (first) return first;
  return profile.username.startsWith("reader_") ? null : profile.username;
}

async function readers(): Promise<Reader[]> {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const now = Date.now();
  const real = users.filter(
    (u) =>
      u.email &&
      u.email_confirmed_at &&
      !u.is_anonymous &&
      !(u.banned_until && new Date(u.banned_until).getTime() > now),
  );
  const names = new Map<string, { display_name: string | null; username: string }>();
  const ids = real.map((u) => u.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("profiles").select("id, display_name, username").in("id", ids.slice(i, i + 200));
    if (error) throw error;
    for (const p of data ?? []) names.set(p.id, p);
  }
  return real
    .map((u) => ({ id: u.id, email: u.email!, name: nameFor(names.get(u.id)) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

async function send(reader: Reader, idempotencyKey: string) {
  const { subject, html, text } = renderAnnouncement(announcement, { name: reader.name, siteUrl, supportEmail: SUPPORT_EMAIL });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from, to: [reader.email], reply_to: SUPPORT_EMAIL, subject, html, text }),
    });
    if (res.ok) return;
    if (res.status === 429 && attempt < 5) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }
    throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

// Always leave a preview to look at.
const preview = renderAnnouncement(announcement, { name: "Reader", siteUrl, supportEmail: SUPPORT_EMAIL });
const previewPath = join(tmpdir(), `${announcement.slug}.html`);
writeFileSync(previewPath, preview.html);
console.log(`"${announcement.subject}"\nPreview: ${previewPath}\n`);

if (to) {
  const all = await readers();
  const match = all.find((r) => r.email.toLowerCase() === to.toLowerCase());
  await send({ id: match?.id ?? "test", email: to, name: match?.name ?? null }, `${announcement.slug}-test-${Date.now()}`);
  console.log(`Sent to ${to}.`);
  process.exit(0);
}

let list = await readers();
if (after) list = list.filter((r) => r.id > after);
console.log(`${list.length} readers${after ? ` after ${after}` : ""}.`);

if (!apply) {
  console.log("Dry run: nothing sent. Add --apply to send.");
  process.exit(0);
}

let sent = 0;
let failed = 0;
for (const reader of list) {
  try {
    await send(reader, `${announcement.slug}-${reader.id}`);
    sent += 1;
    console.log(`sent ${reader.id}`);
  } catch (e) {
    failed += 1;
    console.error(`FAILED ${reader.id}:`, e instanceof Error ? e.message : e);
  }
  // Stay under Resend's default limit of a few requests a second.
  await new Promise((r) => setTimeout(r, 600));
}
console.log(`\nDone: ${sent} sent, ${failed} failed.`);
if (failed) process.exitCode = 1;
