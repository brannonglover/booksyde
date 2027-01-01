import { formatDay } from "@booksyde/shared";
import Link from "next/link";
import { Suspense } from "react";
import { requireLibrarian } from "@/lib/author-access";

const LABELS = { pending: "Waiting", approved: "Approved", rejected: "Turned down", withdrawn: "Withdrawn" };

export default function BookRequestsPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <BookRequests />
    </Suspense>
  );
}

async function BookRequests() {
  const { supabase } = await requireLibrarian();
  const select = "id, kind, status, title, created_at, decided_at, works ( title ), authors ( name )";
  const [open, recent] = await Promise.all([
    supabase.from("catalog_requests").select(select).eq("status", "pending").order("created_at").limit(200),
    supabase.from("catalog_requests").select(select).in("status", ["approved", "rejected"]).order("decided_at", { ascending: false }).limit(25),
  ]);
  if (open.error) throw open.error;
  if (recent.error) throw recent.error;
  return (
    <div className="flex flex-col gap-12">
      <List title="Books to review" rows={open.data} empty="Nothing waiting. New requests are emailed to support, too." />
      <List title="Decided lately" rows={recent.data} empty="No decisions yet." />
    </div>
  );

  function List({ title, rows, empty }: { title: string; rows: NonNullable<typeof open.data>; empty: string }) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="font-display text-4xl">{title}</h1>
        {rows.length === 0 ? <p className="text-muted">{empty}</p> : null}
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/books/${r.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 hover:text-accent">
                <span className="font-display text-2xl">{r.works?.title ?? r.title}</span>
                <span className="text-sm text-muted">
                  {r.authors.name} · {r.kind === "new_book" ? "New book" : "Correction"} · {LABELS[r.status]} · {formatDay(r.decided_at ?? r.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }
}
