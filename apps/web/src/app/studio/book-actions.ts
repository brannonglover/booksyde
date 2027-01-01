"use server";

import {
  BOOK_REQUEST_ERRORS,
  type BookCorrection,
  bookLinksSchema,
  comingLabel,
  bookSeries,
  correctionSchema,
  fieldErrors,
  getWork,
  newBookSchema,
  requestBook,
  setBookLinks,
  withdrawBookRequest,
} from "@booksyde/shared";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { announceBookRequest } from "@/lib/author-claims";
import { requireAuthor } from "@/lib/author-access";
import { canImportBooks, findCatalogueMatch } from "@/lib/open-library-import";

export type BookFormState = {
  saved?: boolean;
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
  /** A book of theirs we already have, instead of adding it again. */
  held?: { id: string; title: string };
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/** The link rows as typed: "link_label" and "link_url", once per row. */
function linkRows(form: FormData) {
  const urls = form.getAll("link_url").map(String);
  return form.getAll("link_label").map((label, i) => ({ label: String(label), url: urls[i] ?? "" }));
}

function details(form: FormData) {
  return {
    title: text(form, "title"),
    subtitle: text(form, "subtitle"),
    description: text(form, "description"),
    release_date: text(form, "release_date"),
    release_confirmed: text(form, "release_confirmed") === "yes",
    isbn_13: text(form, "isbn_13"),
    series_name: text(form, "series_name"),
    series_position: text(form, "series_position"),
    note: text(form, "note"),
  };
}

const isUpcoming = (date: string | null) => Boolean(comingLabel({ release_date: date, release_confirmed: false }));

function refused(e: unknown): BookFormState {
  const known = e instanceof Error ? BOOK_REQUEST_ERRORS[e.message] : undefined;
  if (!known) console.error("[author studio] sending a book request failed", e);
  return { error: known ?? "We couldn’t send that. Please try again." };
}

export async function saveBookLinks(_prev: BookFormState, form: FormData): Promise<BookFormState> {
  const workId = text(form, "workId");
  const { supabase, author } = await requireAuthor(text(form, "authorId"), "/books");
  if (!author.books.some((b) => b.id === workId)) return { error: "That isn’t one of your books any more." };
  const parsed = bookLinksSchema.safeParse(linkRows(form));
  if (!parsed.success) {
    // By row ("0.url"); anything about the whole list has no path.
    const errors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return { error: errors[""] ?? "A link needs another look.", fieldErrors: errors };
  }
  try {
    await setBookLinks(supabase, author.id, workId, parsed.data);
  } catch (e) {
    console.error("[author studio] saving links failed", e);
    return { error: "We couldn’t save your links. Please try again." };
  }
  updateTag(`work:${workId}`);
  return { saved: true };
}

export async function submitNewBook(_prev: BookFormState, form: FormData): Promise<BookFormState> {
  const { supabase, user, author } = await requireAuthor(text(form, "authorId"), "/books/new");
  const parsed = newBookSchema.safeParse({ ...details(form), links: linkRows(form) });
  if (!parsed.success) {
    // fieldErrors() names whole fields; a link's error also needs its row ("links.0.url").
    const links = parsed.error.issues.filter((i) => i.path[0] === "links").map((i) => [i.path.join("."), i.message]);
    return { error: "A few things need another look.", fieldErrors: { ...fieldErrors(parsed.error), ...Object.fromEntries(links) } };
  }
  const book = parsed.data;

  // Already theirs? Then there's nothing to add. One filed without them still goes through, for a librarian to join up.
  if (canImportBooks) {
    const held = await findCatalogueMatch({ title: book.title!, authors: [author.name], isbns: book.isbn_13 ? [book.isbn_13] : [] }).catch(() => null);
    const theirs = author.books.find((b) => b.id === held?.id);
    if (theirs) return { held: { id: theirs.id, title: theirs.title } };
  }

  try {
    const id = await requestBook(supabase, author.id, null, book, text(form, "cover_path") || null);
    after(() => announceBookRequest(id, book.title!, author.name));
  } catch (e) {
    return refused(e);
  }
  captureServerEvent(user.id, AnalyticsEvent.AuthorBookSubmitted, { author_id: author.id, kind: "new_book", upcoming: isUpcoming(book.release_date) });
  redirect(`/studio/${author.id}/books?sent=1`);
}

export async function submitCorrection(_prev: BookFormState, form: FormData): Promise<BookFormState> {
  const workId = text(form, "workId");
  const { supabase, user, author } = await requireAuthor(text(form, "authorId"), "/books");
  const parsed = correctionSchema.safeParse(details(form));
  if (!parsed.success) return { error: "A few things need another look.", fieldErrors: fieldErrors(parsed.error) };
  const work = author.books.some((b) => b.id === workId) ? await getWork(supabase, workId) : null;
  if (!work) return { error: "That isn’t one of your books any more." };

  // The form starts out filled in, so keep only what they changed.
  const typed = parsed.data;
  const series = bookSeries(work);
  const changed = <T,>(now: T | null, was: T | null | undefined) => (now !== null && now !== (was ?? null) ? now : null);
  const seriesMoved = changed(typed.series_name, series?.name) !== null || changed(typed.series_position, series?.position) !== null;
  const dateMoved = changed(typed.release_date, work.release_date) !== null || (typed.release_date !== null && typed.release_confirmed !== work.release_confirmed);
  const change: BookCorrection = {
    title: changed(typed.title, work.title),
    subtitle: changed(typed.subtitle, work.subtitle),
    description: changed(typed.description, work.description?.replace(/\r\n?/g, "\n").trim()),
    release_date: dateMoved ? typed.release_date : null,
    release_confirmed: dateMoved && typed.release_confirmed,
    isbn_13: work.editions.some((e) => e.isbn_13 === typed.isbn_13) ? null : typed.isbn_13,
    series_name: seriesMoved ? typed.series_name : null,
    series_position: seriesMoved ? typed.series_position : null,
    note: typed.note,
  };
  const cover = text(form, "cover_path") || null;
  if (!cover && Object.values(change).every((v) => v === null || v === false)) {
    return { error: "Nothing’s different yet. Change what’s wrong, or tell us about it in the note." };
  }
  try {
    const id = await requestBook(supabase, author.id, workId, change, cover);
    after(() => announceBookRequest(id, work.title, author.name));
  } catch (e) {
    return refused(e);
  }
  captureServerEvent(user.id, AnalyticsEvent.AuthorBookSubmitted, { author_id: author.id, kind: "correction", upcoming: isUpcoming(typed.release_date) });
  redirect(`/studio/${author.id}/books?sent=1`);
}

export async function withdrawRequest(form: FormData) {
  const { supabase, author } = await requireAuthor(text(form, "authorId"), "/books");
  await withdrawBookRequest(supabase, text(form, "requestId"));
  revalidatePath(`/studio/${author.id}/books`);
}
