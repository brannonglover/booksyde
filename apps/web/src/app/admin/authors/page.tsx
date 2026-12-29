import { authorPath } from "@booksyde/shared";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/author-access";
import { when } from "../claims";
import { RevokeForm } from "./revoke-form";

export default function VerifiedAuthorsPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <VerifiedAuthors />
    </Suspense>
  );
}

async function VerifiedAuthors() {
  const { supabase } = await requireAdmin("/admin/authors");
  const { data, error } = await supabase
    .from("author_managers")
    .select("author_id, created_at, authors ( id, name, slug, is_verified, followers_count ), profiles ( username )")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-display text-4xl">Verified authors</h1>
      {data.length === 0 ? <p className="text-muted">None yet. They’ll appear here once a claim is approved.</p> : null}
      <ul className="divide-y divide-border">
        {data.map((m) => (
          <li key={m.author_id} className="flex flex-wrap items-start justify-between gap-4 py-4">
            <div>
              <Link href={authorPath(m.authors)} className="font-display text-2xl hover:text-accent">
                {m.authors.name}
              </Link>
              <p className="text-sm text-muted">
                @{m.profiles.username} · since {when(m.created_at)} · {m.authors.followers_count}{" "}
                {m.authors.followers_count === 1 ? "follower" : "followers"}
              </p>
            </div>
            <RevokeForm authorId={m.author_id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
