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
 * "Tip of my tongue": a reader describes a book they can't name, and Claude
 * suggests the likely ones.
 */

/** Asks a reader may make a day. */
export const MAX_TIP_ASKS_PER_DAY = 20;

export const tipAskSchema = z.object({
  description: z
    .string()
    .trim()
    .min(12, "Tell us a little more: a character, the plot, the cover, roughly when you read it.")
    .max(1000, "That’s plenty to go on; keep it under 1,000 characters."),
});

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
