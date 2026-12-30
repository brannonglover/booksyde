"use server";

import {
  answerAuthorClaim,
  authorClaimSchema,
  authorProfileSchema,
  CLAIM_ERRORS,
  fieldErrors,
  getAuthor,
  isAuthorProfileComplete,
  submitAuthorClaim,
  updateAuthorProfile,
} from "@booksyde/shared";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { announceClaim, authorTags } from "@/lib/author-claims";
import { requireAuthor, requireReader } from "@/lib/author-access";

export type StudioFormState = {
  saved?: boolean;
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function claimAuthor(_prev: StudioFormState, form: FormData): Promise<StudioFormState> {
  const { supabase, user } = await requireReader("/studio/claim");
  const parsed = authorClaimSchema.safeParse({
    authorId: text(form, "authorId") || null,
    name: text(form, "name"),
    website: text(form, "website"),
    publisher: text(form, "publisher"),
    email: text(form, "email").trim(),
    social: text(form, "social"),
    books: text(form, "books"),
    details: text(form, "details"),
    founding: form.get("founding") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const id = await submitAuthorClaim(supabase, parsed.data);
    const { data: author } = parsed.data.authorId
      ? await supabase.from("authors").select("name").eq("id", parsed.data.authorId).maybeSingle()
      : { data: null };
    after(() => announceClaim(id, author?.name ?? parsed.data.name ?? "an author"));
  } catch (e) {
    const known = e instanceof Error ? CLAIM_ERRORS[e.message] : undefined;
    if (!known) console.error("[author claims] submitting failed", e);
    return { error: known ?? "We couldn’t send your claim. Please try again." };
  }
  captureServerEvent(user.id, AnalyticsEvent.AuthorClaimSubmitted, {
    author_id: parsed.data.authorId,
    new_author: !parsed.data.authorId,
  });
  redirect("/studio?claimed=1");
}

export async function answerClaim(_prev: StudioFormState, form: FormData): Promise<StudioFormState> {
  const { supabase } = await requireReader("/studio");
  const reply = text(form, "reply").trim();
  if (!reply) return { error: "Write your answer first." };
  if (reply.length > 2000) return { error: "Keep it under 2,000 characters." };
  const id = text(form, "claimId");
  try {
    await answerAuthorClaim(supabase, id, reply);
  } catch (e) {
    console.error("[author claims] answering failed", e);
    return { error: "We couldn’t send that. Please try again." };
  }
  after(() => announceClaim(id, "an author (they’ve answered your question)"));
  redirect("/studio?claimed=1");
}

export async function saveAuthorProfile(_prev: StudioFormState, form: FormData): Promise<StudioFormState> {
  const { supabase, user, author: before } = await requireAuthor(text(form, "authorId"), "/profile");
  const parsed = authorProfileSchema.safeParse(Object.fromEntries([...form].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), error: "A few things need another look." };
  try {
    await updateAuthorProfile(supabase, before.id, parsed.data);
  } catch (e) {
    console.error("[author studio] saving the profile failed", e);
    return { error: "We couldn’t save your page. Please try again." };
  }
  (await authorTags(supabase, before.id)).forEach((tag) => updateTag(tag));
  const saved = await getAuthor(supabase, before.id);
  if (saved && isAuthorProfileComplete(saved) && !isAuthorProfileComplete(before)) {
    captureServerEvent(user.id, AnalyticsEvent.AuthorProfileCompleted, { author_id: before.id });
  }
  return { saved: true };
}

/** After a new photo or banner goes up from the browser: show it everywhere now. */
export async function authorPictureChanged(authorId: string) {
  const { supabase } = await requireAuthor(authorId, "/profile");
  (await authorTags(supabase, authorId)).forEach((tag) => updateTag(tag));
}
