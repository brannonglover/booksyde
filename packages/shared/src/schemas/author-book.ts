import { z } from "zod";
import { isbn10To13, isValidIsbn13, normalizeIsbn } from "../utils/isbn";
import { optionalText, webAddress } from "./author";

/*
 * What authors type about their books: where to buy them, books to add and
 * corrections. The database checks the same limits (see the author_books migration).
 */

export const MAX_BOOK_LINKS = 5;

export type BookLink = { label: string; url: string };

const shopLink = webAddress({ httpsOnly: true, max: 500 });

/** Rows of a name and an address; empty rows are dropped. Errors point at the row ("links.0.url"). */
export const bookLinksSchema = z
  .array(z.object({ label: z.string().trim().max(40, "Keep it under 40 characters."), url: z.string().trim() }))
  .transform((rows, ctx) => {
    const links: BookLink[] = [];
    rows.forEach((row, i) => {
      if (!row.label && !row.url) return;
      const url = shopLink.safeParse(row.url);
      if (!url.success || !url.data) ctx.addIssue({ code: "custom", path: [i, "url"], message: "That doesn’t look like a web address." });
      else if (!row.label) ctx.addIssue({ code: "custom", path: [i, "label"], message: "What’s this shop called?" });
      else links.push({ label: row.label, url: url.data });
    });
    if (links.length > MAX_BOOK_LINKS) ctx.addIssue({ code: "custom", message: `Up to ${MAX_BOOK_LINKS} links.` });
    return links;
  });

const isbn = z
  .string()
  .nullish()
  .transform((raw, ctx) => {
    if (!raw?.trim()) return null;
    const typed = normalizeIsbn(raw);
    const thirteen = typed.length === 10 ? isbn10To13(typed) : typed;
    if (!thirteen || !/^97[89]/.test(thirteen) || !isValidIsbn13(thirteen)) {
      ctx.addIssue({ code: "custom", message: "That ISBN doesn’t add up. Check it against the back cover." });
      return z.NEVER;
    }
    return thirteen;
  });

const day = z
  .string()
  .nullish()
  .transform((raw, ctx) => {
    if (!raw) return null;
    const at = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00Z`) : null;
    // Also catches "2027-02-31", which Date would roll into March.
    if (!at || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== raw || raw < "1400" || raw > "2100") {
      ctx.addIssue({ code: "custom", message: "That date doesn’t look right." });
      return z.NEVER;
    }
    return raw;
  });

const position = z
  .string()
  .trim()
  .nullish()
  .transform((raw, ctx) => {
    if (!raw) return null;
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(raw)) {
      ctx.addIssue({ code: "custom", message: "A number, like 2 or 2.5." });
      return z.NEVER;
    }
    return Number(raw);
  });

const details = {
  title: optionalText(300),
  subtitle: optionalText(300),
  description: optionalText(5000),
  release_date: day,
  release_confirmed: z.boolean().default(false),
  isbn_13: isbn,
  series_name: optionalText(200),
  series_position: position,
  note: optionalText(2000),
};

const seriesNamed = (b: { series_name: string | null; series_position: number | null }) => b.series_position === null || Boolean(b.series_name);
const whichSeries = { message: "Which series?", path: ["series_name"] };

/** A book we don't have: published already, or still to come. */
export const newBookSchema = z
  .object({ ...details, links: bookLinksSchema })
  .refine((b) => b.title, { message: "What’s it called?", path: ["title"] })
  .refine(seriesNamed, whichSeries);

/** A correction: only what should change. */
export const correctionSchema = z.object(details).refine(seriesNamed, whichSeries);

export type NewBook = z.output<typeof newBookSchema>;
export type BookCorrection = z.output<typeof correctionSchema>;
