import { z } from "zod";
import { isValidIsbn13, isbn10To13, normalizeIsbn } from "../utils/isbn";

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
 * "Ask the librarian": a reader describes a book they can't name, and Claude
 * suggests the likely ones. It's part of search: a search that reads like a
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
});

/** How long a search must sit still before the librarian is asked by itself: each new ask costs money. */
export const LIBRARIAN_PAUSE_MS = 1500;

const wordsOf = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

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

/** One suggestion, as the website returns it (to the page and to the app). */
export type TipSuggestion = {
  title: string;
  author: string;
  year: number | null;
  /** Why Claude thinks it's this one, in a sentence, for the reader. */
  why: string;
  /** How sure Claude is. */
  confidence: "high" | "medium" | "low";
  /** The Open Library work, when we found it there (null otherwise). */
  olid: string | null;
  coverId: number | null;
  /** Our own work id, when the book is already on Booksyde. */
  workId: string | null;
};
