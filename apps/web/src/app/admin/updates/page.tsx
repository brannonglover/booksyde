import { formatDay, REPORT_REASONS } from "@booksyde/shared";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/author-access";
import { ModerateForm } from "./moderate-form";

type Search = Promise<Record<string, string | string[] | undefined>>;

const DONE: Record<string, string> = {
  hide: "Taken down, and its author’s been told why.",
  "hide-not-emailed": "Taken down. We couldn’t email its author, but Author Studio tells them why.",
  restore: "It’s back up.",
  dismiss: "Left up.",
};

export default function ReportedUpdatesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <ReportedUpdates searchParams={searchParams} />
    </Suspense>
  );
}

const FIELDS = "id, author_id, title, body, link_url, image_path, published_at, hidden_at, hidden_reason, author_profiles ( authors ( name ) )";

async function ReportedUpdates({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin("/admin/updates");
  const { done } = await searchParams;
  const [reported, down] = await Promise.all([
    supabase
      .from("author_announcements")
      .select(`${FIELDS}, announcement_reports!inner ( user_id, reason, note, created_at )`)
      .is("announcement_reports.resolved_at", null)
      .is("hidden_at", null)
      .order("published_at")
      .limit(100),
    supabase.from("author_announcements").select(FIELDS).not("hidden_at", "is", null).order("hidden_at", { ascending: false }).limit(50),
  ]);
  if (reported.error) throw reported.error;
  if (down.error) throw down.error;
  return (
    <div className="flex flex-col gap-12">
      {typeof done === "string" && DONE[done] ? (
        <p role="status" className="rounded-2xl border border-success/40 bg-success/10 px-5 py-4">
          {DONE[done]}
        </p>
      ) : null}
      <section className="flex flex-col gap-4">
        <h1 className="font-display text-4xl">Reported updates</h1>
        {reported.data.length === 0 ? <p className="text-muted">Nothing reported. If something is, we’ll email support that day.</p> : null}
        {reported.data.map((u) => (
          <Update key={u.id} update={u}>
            <ul className="flex flex-col gap-1 border-l-2 border-highlight pl-4 text-sm">
              {u.announcement_reports.map((r) => (
                <li key={r.user_id}>
                  <strong className="font-semibold">{REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? r.reason}</strong>
                  {r.note ? `: ${r.note}` : ""} <span className="text-muted">· {formatDay(r.created_at)}</span>
                </li>
              ))}
            </ul>
          </Update>
        ))}
      </section>
      {down.data.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-4xl">Taken down</h2>
          {down.data.map((u) => (
            <Update key={u.id} update={u}>
              <p className="text-sm">
                <strong className="font-semibold">We told them:</strong> {u.hidden_reason}
              </p>
            </Update>
          ))}
        </section>
      ) : null}
    </div>
  );

  function Update({ update: u, children }: { update: NonNullable<typeof down.data>[number]; children: React.ReactNode }) {
    return (
      <article className="flex flex-col gap-4 rounded-2xl border border-border p-5">
        <header>
          <p className="text-sm text-muted">
            <Link href={`/authors/${u.author_id}/updates?post=${u.id}`} className="font-semibold text-accent hover:underline">
              {u.author_profiles.authors.name}
            </Link>{" "}
            · {formatDay(u.published_at!)}
          </p>
          {u.title ? <h3 className="font-display text-2xl">{u.title}</h3> : null}
        </header>
        <p className="whitespace-pre-line [overflow-wrap:anywhere]">{u.body}</p>
        {u.link_url ? <p className="break-all text-sm text-muted">Links to {u.link_url}</p> : null}
        {u.image_path ? (
          <a href={supabase.storage.from("author-media").getPublicUrl(u.image_path).data.publicUrl} target="_blank" rel="noreferrer" className="self-start text-sm text-accent underline underline-offset-4">
            See its picture ↗
          </a>
        ) : null}
        {children}
        <ModerateForm id={u.id} hidden={Boolean(u.hidden_at)} />
      </article>
    );
  }
}
