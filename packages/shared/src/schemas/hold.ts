import { z } from "zod";
import { isValidIsbn13, isbn10To13, normalizeIsbn } from "../utils/isbn";
import { wishFor } from "../utils/wish";
import { wordsOf } from "../utils/words";

/*
 * "Place a hold": a book nobody has catalogued yet, which we keep looking for
 * and add (and email the reader about) once it turns up. Title matching needs
 * an author; an ISBN alone is exact.
 */

/** Open holds a reader may have at once. */
export const MAX_OPEN_HOLDS = 25;

/** An ISBN-10 or -13 as typed (dashes and spaces fine), as an ISBN-13; null when blank. */
const isbnField = z
  .string()
  .trim()
  .max(20)
  .nullish()
  .transform((raw, ctx) => {
    if (!raw) return null;
    const clean = normalizeIsbn(raw);
    const isbn13 = clean.length === 10 ? isbn10To13(clean) : clean;
    if (!isbn13 || !isValidIsbn13(isbn13)) {
      ctx.addIssue({ code: "custom", message: "That ISBN doesn’t look right. Check the back cover, or leave it blank." });
      return z.NEVER;
    }
    return isbn13;
  });

const blankToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

export const holdInputSchema = z
  .object({
    title: z.string().trim().min(1, "Which book? Add its title.").max(300),
    author: z.string().max(200).nullish().transform(blankToNull),
    isbn: isbnField,
  })
  .refine((h) => h.author || h.isbn, { message: "Add the author (or the ISBN) so we can tell it apart.", path: ["author"] });

export type HoldInput = z.input<typeof holdInputSchema>;
export type Hold = z.output<typeof holdInputSchema>;

/*
 * "Ask the librarian": a reader describes a book they can't name, or the kind
 * they'd like to read, and Claude suggests some. It's part of search: a search that reads like a
 * description and finds nothing is asked by itself, any other with a button.
 */

/** New asks a reader may make a day (answers we already have don't count). */
export const MAX_TIP_ASKS_PER_DAY = 20;

export const tipAskSchema = z.object({
  description: z
    .string()
    .trim()
    .min(12, "Tell us a little more: a character, the plot, the cover, roughly when you read it.")
    .max(1000, "That’s plenty to go on; keep it under 1,000 characters."),
  /** The moods or genres picked alongside the search, which narrow what it's asking for. */
  tags: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(5).default([]),
});

/** How long a search must sit still before the librarian is asked by itself: each new ask costs money. */
export const LIBRARIAN_PAUSE_MS = 1500;

/** Whether a search is long enough to put to the librarian at all (titles, names and moods mostly aren't). */
export function canAskLibrarian(q: string) {
  return !q.trim().startsWith("@") && wordsOf(q).filter((w) => /\p{L}/u.test(w)).length >= 3 && tipAskSchema.safeParse({ description: q }).success;
}

/** Whether a search reads like a description of a book ("two kids hide in a museum"): five words or more. */
export function looksLikeDescription(q: string) {
  return canAskLibrarian(q) && wordsOf(q).filter((w) => /\p{L}/u.test(w)).length >= 5;
}

const SMALL_WORDS = new Set("a an and at by for from in into is it of on or the to with".split(" "));

/**
 * Whether a search seems to name this book: most of its words are in the title
 * or the authors' names. Open Library answers a description with whatever
 * mentions those words somewhere, which isn't the same thing.
 */
export function namesBook(q: string, book: { title: string; authors: string[] }) {
  const typed = [...new Set(wordsOf(q))];
  const telling = typed.filter((w) => !SMALL_WORDS.has(w));
  const wanted = telling.length ? telling : typed;
  const held = new Set(wordsOf([book.title, ...book.authors].join(" ")));
  return wanted.length > 0 && wanted.filter((w) => held.has(w)).length / wanted.length >= 0.6;
}

/** How long a search that may be a description waits for the wider stacks before going to the librarian. */
export const LIBRARIAN_STACKS_WAIT_MS = 3000;

/** Whether a search might be for the librarian, before we know what it finds: a description, or a wish for something to read. */
export function maybeForLibrarian(q: string) {
  return looksLikeDescription(q) || wishFor(q) !== null;
}

/**
 * Whether a search describes a book, or the kind of book wanted, instead of
 * naming one: it reads that way, and none of what it found is what it names.
 * Then the librarian goes first, above "no books" and loose matches. A series
 * counts as a name.
 */
export function describesBook(q: string, found: { title: string; subtitle?: string | null; authors: string[]; series?: string | null }[]) {
  // A wish shares its words with plenty of titles ("books like Fourth Wing"), so only an exact name rules it out.
  if (wishFor(q)) return !found.some((b) => namesExactly(q, b));
  return (
    looksLikeDescription(q) &&
    !found.some((b) => namesBook(q, { title: `${b.title} ${b.series ?? ""}`, authors: b.authors }) || namesWithSubtitle(q, b))
  );
}

const ARTICLES = new Set(["the", "a", "an"]);

/** A title or search as plain words, "&" as "and", without a leading article. */
function plainTitle(s: string) {
  const words = wordsOf(s.replace(/&/g, " and "));
  return words.length > 1 && ARTICLES.has(words[0]) ? words.slice(1) : words;
}

/** How many of a title and subtitle's words must be typed before one of them may be wrong. */
const FORGIVING_WORDS = 6;

/**
 * Whether a search is this book's title with its subtitle, or the start of it
 * ("both of us my life with farrah"). In a long one a word may be wrong,
 * missing or typed twice ("Live To Tell: A Celebration of Friends Lost to
 * AIDS" for Lived to Tell), since so many others agree. An author may follow.
 */
function namesWithSubtitle(q: string, book: { title: string; subtitle?: string | null; authors: string[] }) {
  if (!book.subtitle) return false;
  const typed = plainTitle(q);
  const title = plainTitle(book.title);
  const full = [...title, ...wordsOf(book.subtitle.replace(/&/g, " and "))];
  const people = new Set(wordsOf(book.authors.join(" ")));
  // The search itself, then without an author's name on the end.
  const names = [typed];
  let end = typed.length;
  while (end > 0 && people.has(typed[end - 1])) end--;
  if (end < typed.length) names.push(typed.slice(0, typed[end - 1] === "by" ? end - 1 : end));
  return names.some((words) => {
    // Two words into the subtitle at least: one more word than the title could be anything.
    if (words.length < title.length + 2) return false;
    return startsLike(words, full) <= (words.length >= FORGIVING_WORDS ? 1 : 0);
  });
}

/** How many words must be changed, added or dropped to turn `words` into the start of `full`. */
function startsLike(words: string[], full: string[]) {
  let row = full.map((_, i) => i + 1);
  row.unshift(0);
  for (const [i, word] of words.entries()) {
    const next = [i + 1];
    for (const [j, other] of full.entries()) {
      next.push(Math.min(row[j] + (word === other ? 0 : 1), row[j + 1] + 1, next[j] + 1));
    }
    row = next;
  }
  return Math.min(...row);
}

/**
 * Whether a search is this book's name: its whole title, or the title before
 * any subtitle, alone or with an author ("the women", "the women by kristin
 * hannah", "callie hart quicksilver"). Case, accents and punctuation aside it
 * has to be exact, except that the title's "The" may be left off (not added:
 * "the women" isn't Women) and the author's last word may be half typed.
 * The title may also be typed with its subtitle (see namesWithSubtitle).
 * Stricter than namesBook, because these books go ahead of everything else found.
 */
export function namesExactly(q: string, book: { title: string; subtitle?: string | null; authors: string[] }) {
  if (namesWithSubtitle(q, book)) return true;
  const typed = plainTitle(q);
  const article = wordsOf(q).length > 1 && ARTICLES.has(wordsOf(q)[0]);
  const people = wordsOf(book.authors.join(" "));
  const isAuthor = (words: string[]) => {
    const names = words[0] === "by" ? words.slice(1) : words;
    return (
      names.length > 0 &&
      names.every((w, i) => people.includes(w) || (i === names.length - 1 && w.length > 1 && people.some((p) => p.startsWith(w))))
    );
  };
  return [book.title, book.title.split(/[:;(]/)[0]].some((t) => {
    const title = plainTitle(t);
    if (!title.length || title.length > typed.length) return false;
    // "The" was typed, and this title hasn't got one.
    if (article && !ARTICLES.has(wordsOf(t)[0])) return false;
    if (typed.slice(0, title.length).join(" ") === title.join(" ")) {
      const rest = typed.slice(title.length);
      if (!rest.length || isAuthor(rest)) return true;
    }
    if (typed.slice(-title.length).join(" ") !== title.join(" ")) return false;
    // Author first: the title's own article may sit between them ("kristin hannah the women").
    const before = typed.slice(0, -title.length);
    if (before.length > 1 && ARTICLES.has(before[before.length - 1])) before.pop();
    return isAuthor(before);
  });
}

/** What the librarian took a search for: a book half remembered, or a wish for something to read. */
export type TipKind = "remembering" | "wanting";

/** One suggestion, as the website returns it (to the page and to the app). */
export type TipSuggestion = {
  title: string;
  author: string;
  year: number | null;
  /** Why Claude thinks it's this one (or that they'd like it), in a sentence, for the reader. */
  why: string;
  /** How sure Claude is. */
  confidence: "high" | "medium" | "low";
  /** The Open Library work, when we found it there (null otherwise). */
  olid: string | null;
  coverId: number | null;
  /** Our own work id, when the book is already on Booksyde. */
  workId: string | null;
};
