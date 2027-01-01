import { announcementLabel, authorPath, authorProfileChecklist, formatDay, getAuthorInsights, getMyAnnouncements, promoPath } from "@booksyde/shared";
import Link from "next/link";
import { Suspense } from "react";
import { ShareAuthorButton } from "@/components/share-author-button";
import { requireAuthor } from "@/lib/author-access";
import { Stat, StudioFrame, StudioSkeleton } from "../studio-frame";

type Params = Promise<{ author: string }>;

export default function OverviewPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: Params }) {
  const { supabase, author, authors } = await requireAuthor((await params).author);
  const [updates, insights] = await Promise.all([
    getMyAnnouncements(supabase, author.id),
    // The rest of the page is worth having without them.
    getAuthorInsights(supabase, author.id).catch((e: unknown) => console.error("[studio] insights failed", e)),
  ]);
  const recent = updates.slice(0, 3);
  const shelves = insights?.shelves;
  const todo = authorProfileChecklist(author);
  const left = todo.filter((t) => !t.done).length;
  const button = "rounded-full border border-border px-6 py-2.5 font-semibold hover:border-accent hover:text-accent";
  return (
    <StudioFrame author={author} authors={authors} section="">
      <div className="flex flex-col gap-12">
        <dl className={`grid grid-cols-2 gap-4 ${author.upcoming.length ? "sm:grid-cols-3" : ""}`}>
          <Stat label={author.followers_count === 1 ? "Follower" : "Followers"} value={author.followers_count} />
          <Stat label={author.books.length === 1 ? "Book on Booksyde" : "Books on Booksyde"} value={author.books.length} />
          {author.upcoming.length ? <Stat label="Coming up" value={author.upcoming.length} /> : null}
        </dl>

        {insights ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-3xl">Your readers</h2>
              <Link href={`/studio/${author.id}/insights`} className="text-sm font-semibold text-accent hover:underline">
                See insights →
              </Link>
            </div>
            <dl className={`grid grid-cols-2 gap-4 ${shelves?.counted ? "lg:grid-cols-4" : ""}`}>
              <Stat label={insights.month.views.now === 1 ? "Visit to your page, last 28 days" : "Visits to your page, last 28 days"} value={insights.month.views.now} />
              {shelves?.counted ? (
                <>
                  <Stat label="Want to read" value={shelves.want} />
                  <Stat label="Reading now" value={shelves.reading} />
                  <Stat label="Finished" value={shelves.finished} />
                </>
              ) : (
                <Stat label={insights.month.follows.now === 1 ? "New follower, last 28 days" : "New followers, last 28 days"} value={insights.month.follows.now} />
              )}
            </dl>
          </section>
        ) : null}

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-3xl">{left ? "Finish your page" : "Your page is ready"}</h2>
          <p className="text-muted">
            {left
              ? "This is what readers find when they look you up. A few things are still blank."
              : "Everything’s filled in. Share it where your readers already are: your newsletter, your bio, the back of your next book."}
          </p>
          {left ? (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {todo.map((t) => (
                <li key={t.key}>
                  {t.done ? (
                    <span className="flex items-center gap-3 px-5 py-3.5 text-muted">
                      <span aria-hidden className="text-success">
                        ✓
                      </span>
                      <span className="line-through">{t.label}</span>
                      <span className="sr-only">(done)</span>
                    </span>
                  ) : (
                    <Link href={`/studio/${author.id}/profile#${t.key}`} className="flex items-center gap-3 px-5 py-3.5 font-semibold hover:text-accent">
                      <span aria-hidden className="text-muted">
                        ○
                      </span>
                      {t.label}
                      <span aria-hidden className="ml-auto">
                        →
                      </span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {recent.length ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-3xl">Your latest updates</h2>
              <Link href={`/studio/${author.id}/announcements`} className="text-sm font-semibold text-accent hover:underline">
                See all →
              </Link>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {recent.map((a) => (
                <li key={a.id}>
                  <Link href={`/studio/${author.id}/announcements/${a.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 py-3.5 hover:text-accent">
                    <span className="min-w-0 truncate font-semibold">{a.title ?? a.body}</span>
                    <span className="text-sm text-muted">
                      {announcementLabel(a.kind)} · {a.hidden_at ? "Taken down" : a.published_at ? formatDay(a.published_at) : "Draft"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-label="Quick actions" className="flex flex-wrap items-center gap-3">
          <Link href={`/studio/${author.id}/profile`} className={button}>
            Edit profile
          </Link>
          <Link href={`/studio/${author.id}/books/new`} className={button}>
            Add a book or upcoming release
          </Link>
          <Link href={`/studio/${author.id}/announcements/new`} className={button}>
            Write an update
          </Link>
          <Link href={authorPath(author)} className={button}>
            View public page
          </Link>
          <Link href={`/studio/${author.id}/share`} className={button}>
            QR codes and graphics
          </Link>
          <ShareAuthorButton authorId={author.id} name={author.name} path={promoPath(authorPath(author), author)} location="studio" />
        </section>
      </div>
    </StudioFrame>
  );
}
