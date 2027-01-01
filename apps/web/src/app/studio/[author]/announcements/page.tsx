import { announcementLabel, authorPath, formatDay, getMyAnnouncements } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { StudioFrame, StudioSkeleton } from "../../studio-frame";

export const metadata: Metadata = { title: "Announcements" };

type Props = { params: Promise<{ author: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AnnouncementsPage(props: Props) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Announcements {...props} />
    </Suspense>
  );
}

async function Announcements({ params, searchParams }: Props) {
  const [{ author: id }, { done }] = await Promise.all([params, searchParams]);
  const { supabase, author, authors } = await requireAuthor(id, "/announcements");
  const all = await getMyAnnouncements(supabase, author.id);
  const drafts = all.filter((a) => !a.published_at);
  const out = all.filter((a) => a.published_at);
  return (
    <StudioFrame author={author} authors={authors} section="/announcements">
      <div className="flex flex-col gap-12">
        {done ? (
          <p role="status" className="rounded-2xl border border-success/40 bg-success/10 px-5 py-4">
            {done === "published" ? (
              <>
                <strong className="font-semibold">It’s out.</strong>{" "}
                <Link href={`${authorPath(author)}/updates`} className="text-accent underline underline-offset-4">
                  See it on your page
                </Link>
                .
              </>
            ) : done === "deleted" ? (
              "Deleted."
            ) : (
              "Saved."
            )}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-muted">Tell your readers what’s new: a cover, a date, a signing, how the next one’s going.</p>
          <Link href={`/studio/${author.id}/announcements/new`} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:opacity-90">
            Write an update
          </Link>
        </div>
        {drafts.length ? <List title="Drafts" rows={drafts} /> : null}
        {out.length ? <List title="Published" rows={out} /> : null}
        {all.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-5 py-10 text-center text-muted">
            Nothing yet. Your first update goes on your page, and to {author.followers_count > 0 ? "your followers" : "everyone who follows you from now on"}.
          </p>
        ) : null}
      </div>
    </StudioFrame>
  );

  function List({ title, rows }: { title: string; rows: typeof all }) {
    return (
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-3xl">{title}</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/studio/${author.id}/announcements/${a.id}`} className="group block px-5 py-4">
                <span className="line-clamp-2 font-display text-xl leading-tight group-hover:text-accent">{a.title ?? a.body}</span>
                <span className="mt-1 block text-sm text-muted">
                  {[announcementLabel(a.kind), a.book?.title, a.published_at ? formatDay(a.published_at) : null].filter(Boolean).join(" · ")}
                </span>
                {a.hidden_at ? <span className="mt-1 block text-sm font-semibold text-accent">We’ve taken this down. Open it to see why.</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }
}
