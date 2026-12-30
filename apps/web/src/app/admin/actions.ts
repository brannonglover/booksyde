"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { requireAdmin } from "@/lib/author-access";
import { authorTags, clearAuthorMedia, emailClaimant } from "@/lib/author-claims";

export type AdminFormState = { error?: string };

const PROBLEMS: Record<string, string> = {
  message_needed: "Write them a message first: they’ll see it in the email.",
  already_managed: "Someone else manages this author. Tick the box to move it to this claimant.",
  not_open: "This claim has already been decided.",
  no_such_author: "That author isn’t in the catalogue any more.",
  not_managed: "Nobody manages this author any more.",
};

function problem(e: { message: string }) {
  if (!PROBLEMS[e.message]) console.error("[admin] author claims", e);
  return { error: PROBLEMS[e.message] ?? "That didn’t save. Please try again." };
}

const KINDS = { approve: "approved", reject: "rejected", ask: "needs_info" } as const;

export async function reviewClaim(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const id = String(form.get("claimId") ?? "");
  const decision = String(form.get("decision") ?? "") as keyof typeof KINDS;
  if (!(decision in KINDS)) return { error: "Choose what to do with it." };
  const message = String(form.get("message") ?? "").trim() || null;

  const { data: claim } = await supabase.from("author_claims").select("user_id, requested_name").eq("id", id).maybeSingle();
  if (!claim) return { error: "We can’t find that claim." };
  const { data, error } = await supabase.rpc("review_author_claim", {
    p_claim: id,
    p_decision: decision,
    p_message: message ?? undefined,
    p_author: String(form.get("author") ?? "") || undefined,
    p_transfer: form.get("transfer") === "on",
  });
  if (error) return problem(error);

  const { author_id: authorId, transferred_from: previous } = data[0];
  const { data: author } = authorId ? await supabase.from("authors").select("name").eq("id", authorId).single() : { data: null };
  const authorName = author?.name ?? claim.requested_name ?? "your author page";
  if (decision === "approve") {
    if (previous) {
      // The last owner's pictures aren't handed on with the page.
      await clearAuthorMedia(authorId).catch((e: unknown) => console.error("[admin] clearing author media failed", e));
      await emailClaimant(previous, { kind: "revoked", authorName, message: null });
    }
    (await authorTags(supabase, authorId)).forEach((tag) => updateTag(tag));
    captureServerEvent(claim.user_id, AnalyticsEvent.AuthorClaimApproved, { author_id: authorId });
  }
  const emailed = await emailClaimant(claim.user_id, { kind: KINDS[decision], authorName, message, authorId });
  redirect(`/admin/claims/${id}?done=${emailed ? "emailed" : "not-emailed"}`);
}

/** Gives or takes away the Founding Author mark. */
export async function setFounding(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin("/admin/authors");
  const authorId = String(form.get("authorId") ?? "");
  const { error } = await supabase.rpc("set_founding_author", { p_author: authorId, p_founding: form.get("founding") === "true" });
  if (error) return problem(error);
  (await authorTags(supabase, authorId)).forEach((tag) => updateTag(tag));
  refresh();
  return {};
}

export async function revokeAuthor(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin("/admin/authors");
  const authorId = String(form.get("authorId") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!reason) return { error: PROBLEMS.message_needed };
  const { data: userId, error } = await supabase.rpc("revoke_author_access", { p_author: authorId, p_reason: reason });
  if (error) return problem(error);
  (await authorTags(supabase, authorId)).forEach((tag) => updateTag(tag));
  const { data: author } = await supabase.from("authors").select("name").eq("id", authorId).single();
  await emailClaimant(userId, { kind: "revoked", authorName: author?.name ?? "your author page", message: reason });
  redirect("/admin/authors");
}
