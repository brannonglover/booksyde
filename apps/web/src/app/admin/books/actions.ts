"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireLibrarian } from "@/lib/author-access";
import { authorTags, emailBookDecision } from "@/lib/author-claims";
import { tellOfRelease } from "@/lib/news";
import type { AdminFormState } from "../actions";

const PROBLEMS: Record<string, string> = {
  message_needed: "Tell them why first: they’ll see it in the email.",
  not_open: "This one has already been decided.",
  no_such_book: "That book isn’t in the catalogue any more.",
  isbn_taken: "Another book already has that ISBN. If it’s the same book, choose it above; if not, turn this down and ask them to check the number.",
};

export async function reviewBookRequest(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const id = String(form.get("requestId") ?? "");
  const { supabase } = await requireLibrarian(`/admin/books/${id}`);
  const decision = String(form.get("decision") ?? "");
  const message = String(form.get("message") ?? "").trim() || null;
  const existing = String(form.get("work") ?? "") || undefined;
  if (decision !== "approve" && decision !== "reject") return { error: "Choose what to do with it." };

  const { data: request } = await supabase
    .from("catalog_requests")
    .select("kind, status, author_id, user_id, title, cover_path, works ( title )")
    .eq("id", id)
    .maybeSingle();
  if (!request) return { error: "We can’t find that request." };
  if (request.status !== "pending") return { error: PROBLEMS.not_open };

  let cover: string | undefined;
  if (decision === "approve" && request.cover_path) {
    // Out of the author's folder and into the catalogue's, where it outlasts their account.
    const bucket = supabase.storage.from("catalog-covers");
    const path = `${id}.${request.cover_path.split(".").pop()}`;
    const { data: file, error } = await supabase.storage.from("author-media").download(request.cover_path);
    if (error) {
      console.error("[admin] reading a cover failed", error);
      return { error: "We couldn’t read the cover they sent. Turn it down and ask for it again." };
    }
    const { error: copyError } = await bucket.upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    // Already there from a try that failed further on.
    if (copyError && !/exists/i.test(copyError.message)) {
      console.error("[admin] copying a cover failed", copyError);
      return { error: "We couldn’t save the cover. Please try again." };
    }
    cover = bucket.getPublicUrl(path).data.publicUrl;
  }

  const { data: workId, error } = await supabase.rpc("review_catalog_request", {
    p_request: id,
    p_decision: decision,
    p_message: message ?? undefined,
    p_work: existing,
    p_cover: cover,
  });
  if (error) {
    if (!PROBLEMS[error.message]) console.error("[admin] book request", error);
    return { error: PROBLEMS[error.message] ?? "That didn’t save. Please try again." };
  }

  if (decision === "approve") {
    await tellOfRelease(workId);
    const { data: series } = await supabase.from("series_works").select("series_id").eq("work_id", workId);
    const tags = [...(await authorTags(supabase, request.author_id)), `work:${workId}`, ...(series ?? []).map((s) => `series:${s.series_id}`)];
    new Set(tags).forEach((tag) => updateTag(tag));
  }
  const emailed = await emailBookDecision(request.user_id, {
    approved: decision === "approve",
    correction: request.kind === "correction",
    bookTitle: request.title ?? request.works?.title ?? "your book",
    message,
    authorId: request.author_id,
    workId,
  });
  redirect(`/admin/books/${id}?done=${emailed ? "emailed" : "not-emailed"}`);
}
