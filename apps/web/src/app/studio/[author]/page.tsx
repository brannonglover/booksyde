import { authorPath, authorProfileChecklist } from "@booksyde/shared";
import Link from "next/link";
import { Suspense } from "react";
import { ShareAuthorButton } from "@/components/share-author-button";
import { requireAuthor } from "@/lib/author-access";
import { StudioFrame, StudioSkeleton } from "../studio-frame";

type Params = Promise<{ author: string }>;

export default function OverviewPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: Params }) {
  const { author, authors } = await requireAuthor((await params).author);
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

        <section aria-label="Quick actions" className="flex flex-wrap items-center gap-3">
          <Link href={`/studio/${author.id}/profile`} className={button}>
            Edit profile
          </Link>
          <Link href={`/studio/${author.id}/books/new`} className={button}>
            Add a book or upcoming release
          </Link>
          <Link href={authorPath(author)} className={button}>
            View public page
          </Link>
          <ShareAuthorButton authorId={author.id} name={author.name} path={authorPath(author)} location="studio" />
        </section>
      </div>
    </StudioFrame>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <dt className="mt-1 text-sm text-muted">{label}</dt>
      <dd className="font-display text-5xl leading-none">{value.toLocaleString("en-US")}</dd>
    </div>
  );
}
