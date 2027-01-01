"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/author-access";
import { emailTakenDown } from "@/lib/author-claims";
import type { AdminFormState } from "../actions";

const PROBLEMS: Record<string, string> = {
  message_needed: "Say why first: the author will see it.",
  not_there: "That update’s gone: its author has deleted it.",
};

/** Takes an update down ("hide"), puts it back ("restore") or leaves it up ("dismiss"). */
export async function moderateUpdate(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin("/admin/updates");
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const { data: authorId, error } = await supabase.rpc("moderate_announcement", { p_announcement: id, p_decision: decision, p_reason: reason || undefined });
  if (error) {
    if (!PROBLEMS[error.message]) console.error("[admin] moderating an update", error);
    return { error: PROBLEMS[error.message] ?? "That didn’t save. Please try again." };
  }
  updateTag(`author:${authorId}`);
  let done = decision;
  if (decision === "hide") {
    const [{ data: update }, { data: author }] = await Promise.all([
      supabase.from("author_announcements").select("title, body").eq("id", id).maybeSingle(),
      supabase.from("authors").select("name").eq("id", authorId).maybeSingle(),
    ]);
    const emailed = await emailTakenDown(authorId, {
      id,
      authorName: author?.name ?? "your author",
      title: update?.title ?? `${(update?.body ?? "").slice(0, 60)}…`,
      message: reason,
    });
    if (!emailed) done = "hide-not-emailed";
  }
  redirect(`/admin/updates?done=${done}`);
}
