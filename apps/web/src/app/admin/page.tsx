import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/author-access";
import { claimSelect, STATUS_LABELS, when } from "./claims";

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <Claims />
    </Suspense>
  );
}

async function Claims() {
  const { supabase } = await requireAdmin();
  const [open, recent] = await Promise.all([
    supabase.from("author_claims").select(claimSelect).in("status", ["pending", "needs_info"]).order("created_at").limit(200),
    supabase
      .from("author_claims")
      .select(claimSelect)
      .in("status", ["approved", "rejected", "revoked"])
      .order("decided_at", { ascending: false })
      .limit(25),
  ]);
  if (open.error) throw open.error;
  if (recent.error) throw recent.error;
  // Waiting on us first, then the ones waiting on them.
  const waiting = [...open.data].sort((a, b) => Number(a.status === "needs_info") - Number(b.status === "needs_info"));
  return (
    <div className="flex flex-col gap-12">
      <ClaimList title="To review" claims={waiting} empty="Nothing waiting. New claims are emailed to support, too." />
      <ClaimList title="Decided lately" claims={recent.data} empty="No decisions yet." />
    </div>
  );

  function ClaimList({ title, claims, empty }: { title: string; claims: typeof waiting; empty: string }) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="font-display text-4xl">{title}</h1>
        {claims.length === 0 ? <p className="text-muted">{empty}</p> : null}
        <ul className="divide-y divide-border">
          {claims.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/claims/${c.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 hover:text-accent">
                <span className="font-display text-2xl">
                  {c.authors?.name ?? c.requested_name}
                  {c.authors ? null : <span className="ml-3 align-middle font-sans text-xs text-muted">new author</span>}
                </span>
                <span className="text-sm text-muted">
                  @{c.profiles.username} · {STATUS_LABELS[c.status]} · {when(c.decided_at ?? c.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }
}
