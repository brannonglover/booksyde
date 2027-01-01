import "server-only";

import { getAuthor, getMyAuthors } from "@booksyde/shared";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./supabase/server";

/*
 * Who may open Author Studio and /admin. These decide what's shown; the
 * database checks every write again for itself (see the author_studio
 * migration), so a page that forgot to ask would still change nothing.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in reader, or off to sign in and back to `next`. */
export async function requireReader(next: string) {
  // Per request: Supabase's auth checks the session against the clock.
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return { supabase, user: auth.user };
}

/** An author the signed-in reader manages, with every author they manage (for the switcher). 404 for anyone else. */
export async function requireAuthor(authorId: string, section = "") {
  if (!UUID.test(authorId)) notFound();
  const { supabase, user } = await requireReader(`/studio/${authorId}${section}`);
  const authors = await getMyAuthors(supabase);
  if (!authors.some((a) => a.id === authorId)) notFound();
  const author = await getAuthor(supabase, authorId);
  if (!author) notFound();
  return { supabase, user, author, authors };
}

/** Librarians and admins: whoever may change the catalogue. */
export async function requireLibrarian(next = "/admin/books") {
  const { supabase, user } = await requireReader(next);
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "admin" && data?.role !== "librarian") notFound();
  return { supabase, user, role: data.role };
}

/** Admins only; everyone else gets the page that isn't there. */
export async function requireAdmin(next = "/admin") {
  const { supabase, user } = await requireReader(next);
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "admin") notFound();
  return { supabase, user };
}
