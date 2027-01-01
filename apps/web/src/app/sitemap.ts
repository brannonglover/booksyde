import { authorPath, createBooksydeClient } from "@booksyde/shared";
import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { indexableBookFilter } from "@/lib/seo";
import { siteUrl } from "@/lib/site";

/*
 * Every public page a search engine should know about: the front pages, every
 * book with something on it (see lib/seo.ts), every author with a book here, and
 * the readers and clubs that chose to be public. Uses the cookie-less client, so
 * it lists exactly what a signed-out visitor can see.
 * A single sitemap holds 50,000 URLs; the caps below keep the total under that.
 * Split with generateSitemaps once the catalogue outgrows them.
 */
const MAX_BOOKS = 38_000;
const MAX_AUTHORS = 10_000;
const MAX_MEMBERS = 1_000;

/** Supabase returns at most 1,000 rows per request, so read big tables a page at a time. */
const PAGE = 1000;
async function readAll<T>(
  max: number,
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < max) {
    const from = rows.length;
    const { data, error } = await page(from, Math.min(from + PAGE, max) - 1);
    if (error) {
      console.warn("Sitemap: stopped reading early", error);
      break;
    }
    rows.push(...(data ?? []));
    if (!data || data.length < Math.min(PAGE, max - from)) break;
  }
  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const client = createBooksydeClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
  const [works, authors, profiles, clubs] = await Promise.all([
    // Most-shelved first, so a cap drops the least-read books. id breaks ties so pages don't overlap.
    readAll(MAX_BOOKS, (from, to) =>
      client
        .from("works")
        .select("id, updated_at")
        .or(indexableBookFilter)
        .order("shelved_count", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    // Only authors credited on at least one book; an empty author page has nothing to rank.
    readAll(MAX_AUTHORS, (from, to) =>
      client
        .from("authors")
        .select("id, slug, is_verified, updated_at, work_contributors!inner(role)")
        .eq("work_contributors.role", "author")
        .limit(1, { referencedTable: "work_contributors" })
        .order("followers_count", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    readAll(MAX_MEMBERS, (from, to) =>
      client.from("profiles").select("username, updated_at").eq("is_private", false).order("username").range(from, to),
    ),
    readAll(MAX_MEMBERS, (from, to) =>
      client.from("clubs").select("slug, updated_at").eq("is_private", false).order("slug").range(from, to),
    ),
  ]);

  const pages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/discover`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/clubs`, changeFrequency: "daily", priority: 0.6 },
    { url: `${siteUrl}/authors`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/support`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${siteUrl}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${siteUrl}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  return [
    ...pages,
    ...works.map((w) => ({
      url: `${siteUrl}/books/${w.id}`,
      lastModified: w.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...authors.map((a) => ({
      url: `${siteUrl}${authorPath(a)}`,
      lastModified: a.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...clubs.map((c) => ({
      url: `${siteUrl}/clubs/${c.slug}`,
      lastModified: c.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...profiles.map((p) => ({
      url: `${siteUrl}/u/${p.username}`,
      lastModified: p.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
  ];
}
