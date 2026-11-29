import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { createBooksydeClient } from "@booksyde/shared";
import { supabaseUrl } from "./supabase/env";

/*
 * Starting moods (/api/cron/moods, and `npm run moods:seed` for the backlog):
 * Claude reads each book's title, authors, genres and description and picks
 * up to three of our moods, so browsing by mood works before readers have
 * voted. They're saved as work_tags rows flagged `seeded`, which count as one
 * vote each until three readers have voted on that book's moods (see the
 * starting_moods migration); book pages say they come from the description.
 *
 * Each book is read once: works.moods_checked_at is set whether or not any
 * moods were found. Best-known books go first.
 *
 * Calls go straight to the Claude API with ANTHROPIC_API_KEY.
 */

const MODEL = "claude-opus-5-5";
/** Books per request: enough to share the instructions, few enough that one bad answer costs little. */
const BATCH = 20;
const CONCURRENCY = 4;
/** Descriptions past this are mostly reviews and blurbs; the opening says how the book feels. */
const DESCRIPTION_CHARS = 2000;
export const MAX_STARTING_MOODS = 3;

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
export const canSeedMoods = Boolean(supabaseUrl && secretKey && process.env.ANTHROPIC_API_KEY);

/** Bypasses RLS: only for writing starting moods and marking books checked. */
function adminClient() {
  return createBooksydeClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** What each mood means, as Claude is told it. Slugs match the tags table. */
const MOODS: Record<string, string> = {
  adventurous: "journeys, quests, exploration, derring-do; the reader is swept somewhere far off",
  cozy: "comforting and low-stakes; warm settings, kindness, small pleasures (cozy mysteries count)",
  dark: "grim, disturbing or haunted; violence, cruelty, dread or bleak themes in the foreground",
  emotional: "moving and heartfelt; grief, love or loss that's likely to make readers cry",
  funny: "genuinely comic; written to make readers laugh",
  hopeful: "uplifting; leaves readers lighter, with resilience, healing or a warm ending",
  mysterious: "built around secrets, puzzles or the unexplained that the reader wants solved",
  reflective: "quiet and contemplative; ideas, memory and inner life over plot",
  tense: "suspenseful, high-stakes and gripping; a page-turner readers can't put down",
};
const MOOD_SLUGS = Object.keys(MOODS);

const SYSTEM = `You tag books for Booksyde, a site where readers browse by mood. For each book you're given, choose the moods a typical reader would say it has, from this list only:

${MOOD_SLUGS.map((s) => `- ${s}: ${MOODS[s]}`).join("\n")}

Rules:
- Pick at most ${MAX_STARTING_MOODS}, strongest first. One or two is normal; only add a third if it's clearly there.
- Judge the reading experience, not the subject: a history of war can be reflective, a thriller about a bakery can still be tense.
- Use the description, title, authors and genres. If you know the book well, you may use that knowledge too.
- If there isn't enough to go on (no description and you don't know the book), return an empty list. An empty list is better than a guess.
- Reference works, cookbooks, textbooks and manuals usually get an empty list.`;

const FORMAT = {
  type: "json_schema" as const,
  schema: {
    type: "object",
    properties: {
      books: {
        type: "array",
        items: {
          type: "object",
          properties: {
            n: { type: "integer", description: "The book's number from the list" },
            moods: { type: "array", items: { type: "string", enum: MOOD_SLUGS } },
          },
          required: ["n", "moods"],
          additionalProperties: false,
        },
      },
    },
    required: ["books"],
    additionalProperties: false,
  },
};

type Book = {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  first_published_year: number | null;
  work_contributors: { position: number; authors: { name: string } | null }[];
  work_tags: { tags: { name: string; kind: string } | null }[];
};

export type MoodRunResult = {
  /** Books read and marked checked. */
  checked: number;
  /** Of those, books that got at least one starting mood. */
  withMoods: number;
  /** Starting moods saved. */
  moods: number;
  /** Books left unchecked because their batch failed (they're tried again next run). */
  failed: number;
  stoppedBy: string | null;
  usage: { input: number; output: number };
  /** Per mood, how many books got it this run. */
  byMood: Record<string, number>;
};

function describe(book: Book, n: number) {
  const authors = [...book.work_contributors]
    .sort((a, b) => a.position - b.position)
    .flatMap((c) => (c.authors ? [c.authors.name] : []));
  const genres = book.work_tags.flatMap((t) => (t.tags?.kind === "genre" ? [t.tags.name] : []));
  const description = (book.description ?? "").replace(/\s+/g, " ").trim().slice(0, DESCRIPTION_CHARS);
  return [
    `<book n="${n}">`,
    `Title: ${book.title}${book.subtitle ? `: ${book.subtitle}` : ""}`,
    authors.length ? `By: ${authors.join(", ")}` : null,
    book.first_published_year ? `First published: ${book.first_published_year}` : null,
    genres.length ? `Genres: ${genres.join(", ")}` : null,
    `Description: ${description || "(none)"}`,
    `</book>`,
  ]
    .filter(Boolean)
    .join("\n");
}


/** Claude's moods for a batch of books, keyed by work id. Throws when the batch can't be read. */
async function classify(client: Anthropic, books: Book[]) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    output_config: { effort: "low", format: FORMAT },
    messages: [{ role: "user", content: `Tag these ${books.length} books.\n\n${books.map((b, i) => describe(b, i + 1)).join("\n\n")}` }],
  });
  if (response.stop_reason !== "end_turn") throw new Error(`stopped early (${response.stop_reason})`);
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const parsed = JSON.parse(text) as { books: { n: number; moods: string[] }[] };
  const moods = new Map<string, string[]>();
  for (const { n, moods: picked } of parsed.books) {
    const book = books[n - 1];
    if (!book) continue;
    moods.set(book.id, [...new Set(picked.filter((m) => MOOD_SLUGS.includes(m)))].slice(0, MAX_STARTING_MOODS));
  }
  // A book Claude skipped isn't marked checked, so it's tried again next run.
  return { moods, usage: { input: response.usage.input_tokens, output: response.usage.output_tokens } };
}

/**
 * One pass of the mood job: reads up to `limit` unchecked books (most-shelved
 * first) and saves their starting moods. Stops at `budgetMs`, or when the
 * API turns us away (bad key, no credit). With `apply: false` nothing is written and the
 * moods are only logged.
 */
export async function seedMoods({
  apply = false,
  limit = Infinity,
  budgetMs = 240_000,
  workIds,
  log = () => {},
}: { apply?: boolean; limit?: number; budgetMs?: number; workIds?: string[]; log?: (line: string) => void } = {}): Promise<MoodRunResult> {
  const result: MoodRunResult = { checked: 0, withMoods: 0, moods: 0, failed: 0, stoppedBy: null, usage: { input: 0, output: 0 }, byMood: {} };
  const deadline = Date.now() + budgetMs;
  const db = adminClient();
  const client = new Anthropic({ maxRetries: 3 });

  const { data: tags, error: tagError } = await db.from("tags").select("id, slug").eq("kind", "mood");
  if (tagError) throw tagError;
  const tagId = new Map(tags.map((t) => [t.slug, t.id]));

  // Books already handled this run: skipped on later pages, so a failing book can't stall the
  // queue and a dry run (which marks nothing checked) still moves on.
  const seen = new Set<string>();
  const going = () => !result.stoppedBy && Date.now() < deadline && seen.size < limit;

  while (going()) {
    const want = Math.min(BATCH * CONCURRENCY, limit - seen.size);
    let query = db
      .from("works")
      .select(
        "id, title, subtitle, description, first_published_year, work_contributors ( position, authors ( name ) ), work_tags ( tags ( name, kind ) )",
      )
      .order("shelved_count", { ascending: false })
      .order("id")
      // Applied books drop out of the query once checked; only failures (or, in a dry run, everything seen) come back.
      .limit(want + (apply && !workIds?.length ? result.failed : seen.size));
    query = workIds?.length ? query.in("id", workIds) : query.is("moods_checked_at", null);
    const { data, error } = await query;
    if (error) throw error;
    const page = (data as Book[]).filter((b) => !seen.has(b.id)).slice(0, want);
    if (page.length === 0) break;
    for (const b of page) seen.add(b.id);

    const batches: Book[][] = [];
    for (let i = 0; i < page.length; i += BATCH) batches.push(page.slice(i, i + BATCH));

    await Promise.all(
      batches.map(async (books) => {
        let moods: Map<string, string[]>;
        try {
          const answer = await classify(client, books);
          moods = answer.moods;
          result.usage.input += answer.usage.input;
          result.usage.output += answer.usage.output;
        } catch (e) {
          result.failed += books.length;
          if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
            result.stoppedBy = `Claude API refused the key (${e.status}): ${e.message}`;
          } else if (e instanceof Anthropic.APIError && (e.status === 402 || /credit balance/i.test(e.message))) {
            result.stoppedBy = `Claude API billing: ${e.message}`;
          }
          log(`  batch of ${books.length} failed: ${e instanceof Error ? e.message : String(e)}`);
          return;
        }

        const rows = [...moods].flatMap(([workId, slugs]) =>
          slugs.flatMap((slug) => (tagId.has(slug) ? [{ work_id: workId, tag_id: tagId.get(slug)!, votes: 1, seeded: true }] : [])),
        );
        const checkedIds = [...moods.keys()];
        for (const b of books) {
          const picked = moods.get(b.id);
          if (!picked) {
            result.failed++;
            continue;
          }
          log(`  ${b.title}: ${picked.length ? picked.join(", ") : "(none)"}`);
          for (const m of picked) result.byMood[m] = (result.byMood[m] ?? 0) + 1;
        }
        if (apply) {
          // A book a reader has already tagged with that mood keeps its votes as they are.
          if (rows.length) {
            const { error: insertError } = await db.from("work_tags").upsert(rows, { onConflict: "work_id,tag_id", ignoreDuplicates: true });
            if (insertError) throw insertError;
          }
          if (checkedIds.length) {
            const { error: markError } = await db.from("works").update({ moods_checked_at: new Date().toISOString() }).in("id", checkedIds);
            if (markError) throw markError;
          }
        }
        result.checked += checkedIds.length;
        result.withMoods += checkedIds.filter((id) => moods.get(id)!.length > 0).length;
        result.moods += rows.length;
      }),
    );
  }
  if (!result.stoppedBy && Date.now() >= deadline) result.stoppedBy = "time budget";
  return result;
}
