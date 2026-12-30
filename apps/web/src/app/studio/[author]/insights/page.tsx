import { type AuthorInsights, formatDay, formatRating, getAuthorInsights, SPLIT_FROM } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { Stat, StudioFrame, StudioSkeleton } from "../../studio-frame";
import { WeekBars } from "./week-bars";

/*
 * How the author's page and books are doing: totals from the database, never
 * who. Shop links are taps, not sales, and the page says so.
 */

export const metadata: Metadata = { title: "Insights" };

type Params = Promise<{ author: string }>;

export default function InsightsPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Insights params={params} />
    </Suspense>
  );
}

async function Insights({ params }: { params: Params }) {
  const { supabase, author, authors } = await requireAuthor((await params).author, "/insights");
  const insights = await getAuthorInsights(supabase, author.id).catch((e: unknown) => {
    console.error("[studio] insights failed", e);
    return null;
  });
  return (
    <StudioFrame author={author} authors={authors} section="/insights">
      {insights ? (
        <div className="flex flex-col gap-14">
          <p className="max-w-2xl text-muted">
            How readers on Booksyde are finding you and your books. These are totals: we never show who. They count what
            happens here, so they aren’t sales.
          </p>
          <LastMonth insights={insights} followers={author.followers_count} />
          <Weeks insights={insights} />
          <Shelves insights={insights} />
          <Books insights={insights} authorId={author.id} />
        </div>
      ) : (
        <p role="alert" className="rounded-2xl border border-border bg-surface px-5 py-10 text-center text-muted">
          We couldn’t add up your numbers just now. Nothing’s lost; try again in a moment.
        </p>
      )}
    </StudioFrame>
  );
}

function LastMonth({ insights, followers }: { insights: AuthorInsights; followers: number }) {
  const { views, follows, clicks, visits } = insights.month;
  const before = (n: number | null) =>
    insights.countingSince
      ? `Counted since ${formatDay(insights.countingSince)}`
      : n === null
        ? undefined
        : `${n.toLocaleString("en-US")} in the 28 days before`;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">The last 28 days</h2>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={views.now === 1 ? "Visit to your page" : "Visits to your page"} value={views.now} note={before(views.before)} />
        <Stat label={follows.now === 1 ? "New follower" : "New followers"} value={follows.now} note={`${followers.toLocaleString("en-US")} in all`} />
        <Stat label={clicks.now === 1 ? "Shop link followed" : "Shop links followed"} value={clicks.now} note={["Taps, not sales", before(clicks.before)].filter(Boolean).join(". ")} />
        <Stat
          label={visits.now === 1 ? "Visit from your links" : "Visits from your links"}
          value={visits.now}
          note={
            insights.newReaders
              ? `${insights.newReaders.toLocaleString("en-US")} ${insights.newReaders === 1 ? "reader has" : "readers have"} joined through them so far`
              : undefined
          }
        />
      </dl>
    </section>
  );
}

const SERIES = [
  { key: "views", title: "Visits to your page", unit: ["visit", "visits"] },
  { key: "follows", title: "New followers", unit: ["new follower", "new followers"] },
  { key: "clicks", title: "Shop links followed", unit: ["tap", "taps"] },
] as const;

function Weeks({ insights }: { insights: AuthorInsights }) {
  const charts = SERIES.map((s) => ({
    ...s,
    bars: insights.weeks.filter((w) => w[s.key] !== null).map((w) => ({ starts: w.starts, ends: w.ends, value: w[s.key]! })),
  }))
    // One week, or nothing at all, isn't a picture of anything yet.
    .filter((s) => s.bars.length > 1 && s.bars.some((b) => b.value));
  const counted = insights.weeks.find((w) => w.views !== null);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">Week by week</h2>
      {charts.length ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {charts.map((c) => (
              <WeekBars key={c.key} title={c.title} unit={[...c.unit]} bars={c.bars} />
            ))}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-accent">See the numbers</summary>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[30rem] tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-surface text-left text-muted">
                    <th scope="col" className="px-4 py-2.5 font-semibold">Week to</th>
                    {SERIES.map((s) => (
                      <th key={s.key} scope="col" className="px-4 py-2.5 text-right font-semibold">{s.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...insights.weeks].reverse().map((w) => (
                    <tr key={w.ends} className="border-b border-border last:border-0">
                      <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-normal">{formatDay(w.ends)}</th>
                      {SERIES.map((s) => (
                        <td key={s.key} className="px-4 py-2 text-right">
                          {w[s.key]?.toLocaleString("en-US") ?? <span className="text-muted">Not counted</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-muted">New followers are those who still follow you.</p>
          </details>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-muted">
          {counted && insights.weeks.filter((w) => w.views !== null).length < 2
            ? "We’ve only just started counting. Your first weeks will show here soon."
            : "Nothing to draw yet. Share your page and watch this fill in."}
        </p>
      )}
    </section>
  );
}

function Shelves({ insights }: { insights: AuthorInsights }) {
  const { shelves, average, ratings, reviews } = insights;
  const held = shelves.heldBack
    ? `${shelves.counted ? `${shelves.heldBack} ${shelves.heldBack === 1 ? "book isn’t" : "books aren’t"} counted here yet. ` : ""}We tell shelves apart once ${SPLIT_FROM} readers have a book, so nobody’s reading can be guessed.`
    : null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">On readers’ shelves</h2>
      {shelves.counted || ratings || reviews ? (
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {shelves.counted ? (
            <>
              <Stat label="Want to read" value={shelves.want} />
              <Stat label="Reading now" value={shelves.reading} />
              <Stat label="Finished" value={shelves.finished} />
            </>
          ) : null}
          {average !== null ? <Stat label="Average rating" value={formatRating(average)} /> : null}
          {ratings ? <Stat label={ratings === 1 ? "Rating" : "Ratings"} value={ratings} /> : null}
          {reviews ? <Stat label={reviews === 1 ? "Written review" : "Written reviews"} value={reviews} /> : null}
        </dl>
      ) : held ? null : (
        <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-muted">
          No one’s shelved your books here yet. When they do, you’ll see how many want to read, are reading and have finished.
        </p>
      )}
      {held ? <p className="text-sm text-muted">{held}</p> : null}
    </section>
  );
}

function Books({ insights, authorId }: { insights: AuthorInsights; authorId: string }) {
  if (!insights.books.length) return null;
  const n = (value: number | null) => value?.toLocaleString("en-US") ?? "–";
  const cell = "px-4 py-3 text-right";
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">Book by book</h2>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[46rem] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border bg-surface text-muted">
              <th scope="col" className="px-4 py-3 text-left font-semibold">Book</th>
              {["On shelves", "Want to read", "Reading", "Finished", "Rating", "Reviews", "Shop links, 28 days"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 text-right font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {insights.books.map((b) => (
              <tr key={b.id} className="border-b border-border last:border-0">
                <th scope="row" className="min-w-48 px-4 py-3 text-left font-normal">
                  <Link href={`/studio/${authorId}/books/${b.id}`} className="font-display text-lg leading-tight hover:text-accent">
                    {b.title}
                  </Link>
                </th>
                <td className={cell}>{n(b.readers)}</td>
                <td className={cell}>{n(b.want)}</td>
                <td className={cell}>{n(b.reading)}</td>
                <td className={cell}>{n(b.finished)}</td>
                <td className={`${cell} whitespace-nowrap`}>
                  {b.ratings_count ? (
                    <>
                      {formatRating(b.avg_rating)} <span className="text-muted">({n(b.ratings_count)})</span>
                    </>
                  ) : (
                    "–"
                  )}
                </td>
                <td className={cell}>{n(b.reviews)}</td>
                <td className={cell}>{n(b.clicks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
