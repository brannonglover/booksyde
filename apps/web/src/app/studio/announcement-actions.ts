"use server";

import {
  ANNOUNCEMENT_ERRORS,
  announcementSchema,
  deleteAnnouncement,
  fieldErrors,
  getAnnouncement,
  publishAnnouncement,
  removeAnnouncementPicture,
  saveAnnouncement,
} from "@booksyde/shared";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { requireAuthor } from "@/lib/author-access";

export type AnnouncementFormState = {
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
  /** The draft, once it's saved: a second try changes it rather than making another. */
  id?: string;
  /** The picture saved with it. */
  image_path?: string | null;
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/** Saves an update; with `intent` "publish", also publishes it. */
export async function submitAnnouncement(prev: AnnouncementFormState, form: FormData): Promise<AnnouncementFormState> {
  const { supabase, user, author } = await requireAuthor(text(form, "authorId"), "/announcements");
  const existing = text(form, "id") || prev.id || null;
  const kept = { id: existing ?? undefined, image_path: prev.image_path };
  const parsed = announcementSchema.safeParse(Object.fromEntries(["kind", "title", "body", "work_id", "link_url"].map((k) => [k, text(form, k)])));
  if (!parsed.success) return { ...kept, error: "A few things need another look.", fieldErrors: fieldErrors(parsed.error) };
  const image_path = text(form, "image_path") || null;
  const publish = text(form, "intent") === "publish";

  let id: string;
  let told = 0;
  try {
    const before = existing ? await getAnnouncement(supabase, author.id, existing) : null;
    id = await saveAnnouncement(supabase, author.id, existing, { ...parsed.data, image_path });
    if (before?.image_path && before.image_path !== image_path) await removeAnnouncementPicture(supabase, before.image_path);
  } catch (e) {
    return { ...kept, error: inWords(e, "We couldn’t save that. Please try again.") };
  }
  if (publish) {
    try {
      told = await publishAnnouncement(supabase, id);
    } catch (e) {
      return { id, image_path, error: inWords(e, "It’s saved as a draft, but we couldn’t publish it. Please try again.") };
    }
    captureServerEvent(user.id, AnalyticsEvent.AuthorAnnouncementPublished, {
      author_id: author.id,
      kind: parsed.data.kind,
      has_book: Boolean(parsed.data.work_id),
      has_picture: Boolean(image_path),
      told,
    });
  }
  updateTag(`author:${author.id}`);
  redirect(`/studio/${author.id}/announcements?done=${publish ? "published" : "saved"}`);
}

export async function removeAnnouncement(_prev: AnnouncementFormState, form: FormData): Promise<AnnouncementFormState> {
  const { supabase, author } = await requireAuthor(text(form, "authorId"), "/announcements");
  try {
    await deleteAnnouncement(supabase, author.id, text(form, "id"));
  } catch (e) {
    return { error: inWords(e, "We couldn’t delete that. Please try again.") };
  }
  updateTag(`author:${author.id}`);
  redirect(`/studio/${author.id}/announcements?done=deleted`);
}

function inWords(e: unknown, otherwise: string) {
  const known = e instanceof Error ? ANNOUNCEMENT_ERRORS[e.message] : undefined;
  if (!known) console.error("[author studio] announcements", e);
  return known ?? otherwise;
}
