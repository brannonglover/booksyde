"use server";

import { holdInputSchema } from "@booksyde/shared";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { importGoogleBooksId } from "@/lib/google-books-import";
import { checkHoldQuietly, placeHold } from "@/lib/holds";
import { importOpenLibraryWork } from "@/lib/open-library-import";
import { createClient } from "@/lib/supabase/server";

export type ImportState = { error?: string };

/** "Fill in a request slip": add an Open Library (or Google Books) book to the catalogue, then open its page. */
export async function addToCatalogue(_prev: ImportState, form: FormData): Promise<ImportState> {
  const olid = String(form.get("olid") ?? "");
  const googleId = String(form.get("googleId") ?? "");
  let workId: string | null;
  try {
    workId = googleId ? await importGoogleBooksId(googleId) : await importOpenLibraryWork(olid);
  } catch (e) {
    console.error("Adding a book failed", googleId || olid, e);
    return { error: "The stacks are stuck right now. Try again in a moment." };
  }
  if (!workId) return { error: `${googleId ? "Google Books" : "Open Library"} couldn’t find that one after all.` };
  updateTag("catalog-search");
  updateTag("catalog-drawers");
  // A home-page pick that was a search can now open the book itself.
  updateTag("featured");
  updateTag("season-picks");
  redirect(`/books/${workId}`);
}

/* ------------------------------------------------------------------ Holds */

export type HoldState = { error?: string; placed?: { id: string; title: string; duplicate: boolean } };

/** "Place a hold": we keep looking for a book nobody has catalogued yet (see lib/holds.ts). */
export async function placeHoldAction(_prev: HoldState, form: FormData): Promise<HoldState> {
  const user = await currentUserId();
  if (!user) return { error: "Sign in to place a hold, so we know who to tell." };
  const parsed = holdInputSchema.safeParse({
    title: form.get("title"),
    author: form.get("author"),
    isbn: form.get("isbn"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details and try again." };
  try {
    const placed = await placeHold(user, parsed.data);
    if (!placed.ok) return { error: placed.error };
    if (!placed.duplicate) after(() => checkHoldQuietly(placed.id));
    return { placed: { id: placed.id, title: parsed.data.title, duplicate: placed.duplicate } };
  } catch (e) {
    console.error("[holds] placing failed", e);
    return { error: "We couldn’t place that hold. Try again in a moment." };
  }
}

/** Cancels one of the reader's own holds (row-level security keeps it to theirs). */
export async function cancelHoldAction(holdId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("book_holds").delete().eq("id", holdId);
  return error ? { error: "We couldn’t cancel it. Try again." } : {};
}

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
