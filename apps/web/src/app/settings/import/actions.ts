"use server";

import { goodreadsBatchSchema } from "@booksyde/shared";
import { importGoodreadsRows, type BatchRows } from "@/lib/goodreads-batch";
import { canImportBooks } from "@/lib/open-library-import";
import { createClient } from "@/lib/supabase/server";

export type { RowOutcome } from "@/lib/goodreads-batch";
export type BatchResult = { ok: true; rows: BatchRows } | { ok: false; error: "signed-out" | "invalid" | "unavailable" | "failed" };

/** Match a batch of Goodreads rows to catalogue works and put them on the reader's shelves. */
export async function importGoodreadsBatch(input: unknown): Promise<BatchResult> {
  const parsed = goodreadsBatchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "signed-out" };
  if (!canImportBooks) return { ok: false, error: "unavailable" };

  return importGoodreadsRows(supabase, auth.user.id, { ...parsed.data, platform: "web" });
}
