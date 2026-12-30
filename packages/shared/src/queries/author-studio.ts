import type { Database } from "@booksyde/types";
import type { BooksydeClient } from "../client";
import { AUTHOR_SOCIALS, type AuthorClaim, type AuthorProfileUpdate } from "../schemas/author";
import { authorMediaUrl } from "./authors";

/*
 * Author Studio: claiming an author's page and looking after it. What each
 * reader may do is decided by the database (see the author_studio migration),
 * per author; nothing here is a permission check.
 */

const BUCKET = "author-media";

export type AuthorClaimStatus = Database["public"]["Enums"]["author_claim_status"];

/** The authors the signed-in reader manages, by name. Empty when signed out. */
export async function getMyAuthors(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("author_managers")
    .select("authors ( id, name, slug, photo_url, author_profiles ( photo_path ) )")
    // Admins can see everyone's.
    .eq("user_id", auth.user.id);
  if (error) throw error;
  return (data ?? [])
    .map(({ authors: { author_profiles, ...a } }) => ({
      ...a,
      photo_url: author_profiles?.photo_path ? authorMediaUrl(client, author_profiles.photo_path) : a.photo_url,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type MyAuthor = Awaited<ReturnType<typeof getMyAuthors>>[number];

/** The signed-in reader's claims, newest first. */
export async function getMyClaims(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("author_claims")
    .select("id, status, requested_name, reviewer_message, reply, created_at, authors ( id, name )")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export type MyClaim = Awaited<ReturnType<typeof getMyClaims>>[number];

/** Files a claim and returns its id. Throws an Error whose message is one of CLAIM_ERRORS' keys when it's refused. */
export async function submitAuthorClaim(client: BooksydeClient, claim: AuthorClaim) {
  const { data, error } = await client.rpc("submit_author_claim", {
    p_author: claim.authorId ?? undefined,
    p_name: claim.name ?? undefined,
    p_website: claim.website ?? undefined,
    p_publisher: claim.publisher ?? undefined,
    p_email: claim.email ?? undefined,
    p_social: claim.social ?? undefined,
    p_books: claim.books ?? undefined,
    p_details: claim.details ?? undefined,
  });
  if (error) throw new Error(error.message);
  if (claim.founding) {
    // The claim is in either way; this only tells whoever reviews it.
    const { error: notNoted } = await client.from("author_claims").update({ wants_founding: true }).eq("id", data);
    if (notNoted) console.error("Noting a would-be Founding Author failed", notNoted.message);
  }
  return data;
}

/** Why the database refused a claim, in words. */
export const CLAIM_ERRORS: Record<string, string> = {
  signed_out: "You need to be signed in.",
  no_such_author: "We can’t find that author any more. Search for them again.",
  already_yours: "You already manage this author.",
  already_claimed: "You’ve already sent a claim for this author. We’ll email you when we’ve looked at it.",
  too_many_claims: "You have five claims waiting already. We’ll get to those first.",
  no_evidence: "Give us at least one thing to check.",
};

export async function answerAuthorClaim(client: BooksydeClient, claimId: string, reply: string) {
  const { error } = await client.rpc("answer_author_claim", { p_claim: claimId, p_reply: reply });
  if (error) throw new Error(error.message);
}

/** Saves the author's page. Throws if it isn't the signed-in reader's to edit. */
export async function updateAuthorProfile(client: BooksydeClient, authorId: string, input: AuthorProfileUpdate) {
  const socials: Record<string, string> = {};
  for (const { key } of AUTHOR_SOCIALS) if (input[key]) socials[key] = input[key];
  const { bio, website_url, newsletter_url, featured_work_id } = input;
  const { data, error } = await client
    .from("author_profiles")
    .update({ bio, website_url, newsletter_url, featured_work_id, socials })
    .eq("author_id", authorId)
    .select("author_id");
  if (error) throw error;
  // Not theirs: row level security matches no rows rather than failing.
  if (!data?.length) throw new Error("not_yours");
}

export type AuthorPicture = "photo" | "banner";

/**
 * Puts a new photo or banner on the author's page, or takes it off (null).
 * Pictures should already be cropped and small. The old file is cleared out after.
 */
export async function setAuthorPicture(client: BooksydeClient, authorId: string, which: AuthorPicture, picture: Blob | null) {
  const bucket = client.storage.from(BUCKET);
  // A fresh name each time, so caches never show the old one.
  const path = picture ? `${authorId}/${which}-${Date.now()}.jpg` : null;
  if (path && picture) {
    const { error } = await bucket.upload(path, picture, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
  }
  const { data, error } = await client
    .from("author_profiles")
    .update(which === "photo" ? { photo_path: path } : { banner_path: path })
    .eq("author_id", authorId)
    .select("author_id");
  if (error || !data?.length) {
    if (path) await bucket.remove([path]);
    throw error ?? new Error("not_yours");
  }
  try {
    const { data: files } = await bucket.list(authorId, { limit: 100 });
    const stale = (files ?? []).map((f) => `${authorId}/${f.name}`).filter((p) => p.startsWith(`${authorId}/${which}-`) && p !== path);
    if (stale.length) await bucket.remove(stale);
  } catch {
    // A leftover file only costs storage.
  }
  return path ? authorMediaUrl(client, path) : null;
}

/** The parts of a page worth filling in, and whether each is done. */
export function authorProfileChecklist(author: {
  own: { bio: string | null; photo_url: string | null; banner_url: string | null; website_url: string | null; socials: unknown[]; featured_work_id: string | null } | null;
}) {
  const own = author.own;
  return [
    { key: "photo", label: "Add your photo", done: Boolean(own?.photo_url) },
    { key: "bio", label: "Write your biography", done: Boolean(own?.bio) },
    { key: "links", label: "Link your website or socials", done: Boolean(own?.website_url || own?.socials.length) },
    { key: "banner", label: "Add a banner", done: Boolean(own?.banner_url) },
    { key: "featured", label: "Choose a featured book", done: Boolean(own?.featured_work_id) },
  ];
}

/** A page counts as complete with a photo, a biography and somewhere to find them. */
export function isAuthorProfileComplete(author: Parameters<typeof authorProfileChecklist>[0]) {
  return authorProfileChecklist(author)
    .slice(0, 3)
    .every((c) => c.done);
}
