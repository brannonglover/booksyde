import type { Enums } from "@booksyde/types";
import { z } from "zod";
import type { BooksydeClient } from "../client";

/*
 * Reporting and blocking (App Store guideline 1.2). The database does the
 * hiding (see supabase/migrations/20270102000000_reports_and_blocks.sql):
 * what you report and whoever you block drop out of every query you make.
 * These are the writes, plus what the apps need to say so on screen.
 */

export type ReportTarget = Enums<"report_target">;
export type ContentReportReason = Enums<"report_reason">;

/** The reasons offered, in the order shown. */
export const CONTENT_REPORT_REASONS: { value: ContentReportReason; label: string }[] = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate speech" },
  { value: "sexual", label: "Sexual content" },
  { value: "violence", label: "Violence or threats" },
  { value: "self_harm", label: "Self-harm or suicide" },
  { value: "spam", label: "Spam or scams" },
  { value: "other", label: "Something else" },
];

export const reportInputSchema = z.object({
  targetType: z.enum(["club_post", "review", "profile"]),
  targetId: z.string().uuid(),
  reason: z.enum(["spam", "harassment", "hate", "sexual", "violence", "self_harm", "other"]),
  details: z.string().trim().max(1000, "Keep it under 1,000 characters").nullable().optional(),
});

export type ReportInput = z.input<typeof reportInputSchema>;

async function requireUserId(client: BooksydeClient) {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("You need to be signed in.");
  return data.user.id;
}

/**
 * Report a club post, review or profile. Returns the new report's id, so the
 * team can be told about it, or null if you'd already reported it.
 */
export async function reportContent(client: BooksydeClient, input: ReportInput): Promise<{ id: string | null }> {
  const parsed = reportInputSchema.parse(input);
  await requireUserId(client);
  const { data, error } = await client
    .from("reports")
    .insert({
      target_type: parsed.targetType,
      target_id: parsed.targetId,
      reason: parsed.reason,
      details: parsed.details || null,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return { id: null };
  if (error) throw error;
  return { id: data.id };
}

/** Block a reader: hides what they post from you and ends any follow between you. */
export async function blockReader(client: BooksydeClient, userId: string) {
  await requireUserId(client);
  const { error } = await client.from("blocks").insert({ blocked_id: userId });
  if (error && error.code !== "23505") throw error;
}

export async function unblockReader(client: BooksydeClient, userId: string) {
  const me = await requireUserId(client);
  const { error } = await client.from("blocks").delete().match({ blocker_id: me, blocked_id: userId });
  if (error) throw error;
}

/** Everyone you've blocked, most recent first, for settings. */
export async function getBlockedReaders(client: BooksydeClient) {
  const me = await requireUserId(client);
  const { data, error } = await client
    .from("blocks")
    .select("created_at, profiles!blocks_blocked_id_fkey ( id, username, display_name, avatar_url, theme_color )")
    .eq("blocker_id", me)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).flatMap((b) => (b.profiles ? [{ ...b.profiles, blockedAt: b.created_at }] : []));
}

export type BlockedReader = Awaited<ReturnType<typeof getBlockedReaders>>[number];

/**
 * The ids of readers you've blocked, and of things you've reported. For
 * pages that are cached for everyone (a book's reviews on the website) and
 * so have to be filtered in the browser. Empty when signed out.
 */
export async function getMySafetyFilter(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { blocked: new Set<string>(), reported: new Set<string>() };
  const [blocks, reports] = await Promise.all([
    client.from("blocks").select("blocked_id").eq("blocker_id", auth.user.id),
    client.from("reports").select("target_id").eq("reporter_id", auth.user.id),
  ]);
  // Like the lookups below, a failure here costs only the extra hiding in the
  // browser, not the page (the database still filters what it serves).
  return {
    blocked: new Set((blocks.data ?? []).map((b) => b.blocked_id)),
    reported: new Set((reports.data ?? []).map((r) => r.target_id)),
  };
}

export type SafetyFilter = Awaited<ReturnType<typeof getMySafetyFilter>>;

/** Whether you've blocked or reported this reader (both false when signed out, or for yourself). */
export async function getSafetyState(client: BooksydeClient, targetId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user || auth.user.id === targetId) return { blocked: false, reported: false };
  const [block, report] = await Promise.all([
    client.from("blocks").select("blocked_id").match({ blocker_id: auth.user.id, blocked_id: targetId }).maybeSingle(),
    client
      .from("reports")
      .select("id")
      .match({ reporter_id: auth.user.id, target_type: "profile", target_id: targetId })
      .maybeSingle(),
  ]);
  // If this can't be looked up, show the profile as usual rather than not at
  // all: their reviews and posts are still hidden by the database.
  if (block.error || report.error) console.warn("Couldn't check blocks and reports", block.error ?? report.error);
  return { blocked: Boolean(block.data), reported: Boolean(report.data) };
}

export type SafetyState = Awaited<ReturnType<typeof getSafetyState>>;
