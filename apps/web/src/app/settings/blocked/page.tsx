import { getBlockedReaders } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { UnblockButton } from "@/components/unblock-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Blocked readers" };

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function BlockedReadersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Settings</p>
          <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
            Blocked <em className="text-accent">readers</em>
          </h1>
          <p className="mt-3 text-lg text-muted">
            You don’t see their posts, reviews or shelves, and neither of you can follow the other. They aren’t told.
          </p>
        </header>
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-border/40" />}>
          <BlockedList />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function BlockedList() {
  // Per request: Supabase's auth checks the session against the clock.
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/sign-in?next=/settings/blocked");
  const readers = await getBlockedReaders(supabase);
  if (readers.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-muted">You haven’t blocked anyone.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
      {readers.map((r) => {
        const name = r.display_name || r.username;
        return (
          <li key={r.id} className="flex items-center gap-4 px-5 py-4">
            <Avatar name={name} src={null} ink={r.theme_color} className="size-10 shrink-0 rounded-full text-lg" />
            <span className="min-w-0 flex-1">
              <Link href={`/u/${r.username}`} className="block truncate font-semibold hover:text-accent">
                {name}
              </Link>
              <span className="block text-sm text-muted">
                @{r.username} · blocked {dateFormat.format(new Date(r.blockedAt))}
              </span>
            </span>
            <UnblockButton userId={r.id} username={r.username} />
          </li>
        );
      })}
    </ul>
  );
}
