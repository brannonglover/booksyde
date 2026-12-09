"use server";

import { clubInputSchema, clubInvitePath, createClub, fieldErrors, joinClubWithInvite } from "@booksyde/shared";
import { redirect } from "next/navigation";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { createClient } from "@/lib/supabase/server";

export type ClubFormState = {
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
};

export async function startClub(_prev: ClubFormState, form: FormData): Promise<ClubFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/sign-in?next=/clubs/new");

  const parsed = clubInputSchema.safeParse({
    name: String(form.get("name") ?? ""),
    description: String(form.get("description") ?? "").trim() || null,
    cover_color: String(form.get("cover_color") ?? "") || null,
    is_private: form.get("is_private") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  let slug: string;
  try {
    ({ slug } = await createClub(supabase, parsed.data));
  } catch {
    return { error: "We couldn’t start your club. Please try again." };
  }
  // `idea`: the Clubs page starter it began from, if any (see lib/club-starters.ts).
  const idea = String(form.get("idea") ?? "") || null;
  captureServerEvent(auth.user.id, AnalyticsEvent.ClubCreated, { is_private: parsed.data.is_private, slug, idea });
  redirect(`/clubs/${slug}`);
}

export type InviteJoinState = { error?: string };

/** Join the club an invite link belongs to, then go to it. */
export async function joinWithInvite(_prev: InviteJoinState, form: FormData): Promise<InviteJoinState> {
  const token = String(form.get("token") ?? "");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/sign-in?next=${encodeURIComponent(clubInvitePath(token))}`);

  let slug: string | null;
  try {
    slug = await joinClubWithInvite(supabase, token);
  } catch {
    return { error: "We couldn’t add you to the club. Please try again." };
  }
  if (!slug) return { error: "This invite link doesn’t work anymore. Ask for a new one." };
  captureServerEvent(auth.user.id, AnalyticsEvent.ClubJoinedFromInvite, { slug });
  redirect(`/clubs/${slug}`);
}
