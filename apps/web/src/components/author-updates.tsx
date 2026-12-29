import { announcementLabel, type AuthorUpdate, formatDay } from "@booksyde/shared";
import Link from "next/link";
import { BookCover } from "@/components/book-cover";
import { ReportUpdate } from "@/components/report-update";

/** An author's update in full, on their page: their words, a picture, the book it's about and a link out. */
export function AuthorUpdateCard({ update: u, author, highlight = false }: { update: AuthorUpdate; author: string; highlight?: boolean }) {
  const paragraphs = u.body.split(/\n{2,}/).filter(Boolean);
  return (
    <article className={`flex flex-col gap-4 rounded-2xl border bg-surface p-5 sm:p-7 ${highlight ? "border-accent" : "border-border"}`}>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          {announcementLabel(u.kind)}
          <span className="font-normal normal-case tracking-normal text-muted"> · {formatDay(u.published_at!)}</span>
        </p>
        {u.title ? <h3 className="mt-2 text-balance font-display text-3xl leading-tight">{u.title}</h3> : null}
      </header>
      {u.image_url ? (
        // Already small, from our own storage; its shape isn't known until it loads.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={u.image_url} alt={`Picture from ${author}`} loading="lazy" className="max-h-[32rem] max-w-full self-start rounded-xl object-contain" />
      ) : null}
      <div className="max-w-2xl space-y-4 leading-relaxed [overflow-wrap:anywhere]">
        {paragraphs.map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
      </div>
      {u.link_url ? (
        <a
          href={u.link_url}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="self-start font-semibold text-accent underline underline-offset-4"
        >
          {new URL(u.link_url).hostname.replace(/^www\./, "")} <span aria-hidden>↗</span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : null}
      {u.book ? (
        <Link href={`/books/${u.book.id}`} className="group flex items-center gap-4 rounded-xl border border-border bg-surface-raised p-3">
          <BookCover title={u.book.title} author={author} src={u.book.cover_url} color={u.book.cover_color} sizes="48px" className="w-12 shrink-0" />
          <span className="min-w-0">
            <span className="block font-display text-xl leading-tight group-hover:text-accent">{u.book.title}</span>
            {u.coming ? <span className="block text-sm text-muted">{u.coming}</span> : null}
          </span>
        </Link>
      ) : null}
      <ReportUpdate id={u.id} />
    </article>
  );
}
