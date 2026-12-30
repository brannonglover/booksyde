import { type AuthorPage, formatRating, lifeYears } from "@booksyde/shared";
import Image from "next/image";
import Link from "next/link";
import { BookCover } from "@/components/book-cover";
import { VerifiedBadge } from "@/components/verified-badge";

/*
 * The top of an author's page: banner, portrait, name, biography and links.
 * No data of its own, so Author Studio can draw the same thing as a preview of
 * what the author is still typing.
 */

export type HeroAuthor = Pick<
  AuthorPage,
  "name" | "bio" | "photo_url" | "photo_credit" | "photo_credit_url" | "birth_date" | "death_date" | "is_verified" | "is_founding"
> & { own: Pick<NonNullable<AuthorPage["own"]>, "photo_url" | "banner_url" | "website_url" | "newsletter_url" | "socials"> | null };

export function AuthorHero({
  author,
  books,
  as: Heading = "h1",
  children,
}: {
  author: HeroAuthor;
  /** How many of their books we hold. */
  books: number;
  as?: "h1" | "h2";
  /** The follow and share buttons. */
  children?: React.ReactNode;
}) {
  const years = lifeYears(author.birth_date, author.death_date);
  const paragraphs = (author.bio ?? "").split(/\n{2,}/).filter(Boolean);
  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      {author.own?.banner_url ? (
        <div className="relative aspect-[5/2] overflow-hidden rounded-3xl bg-border/40 sm:aspect-[4/1]">
          {/* Already sized for this when it was uploaded. */}
          <Image src={author.own.banner_url} alt="" fill unoptimized priority className="object-cover" />
        </div>
      ) : null}
      <section className="flex flex-col items-center gap-8 text-center sm:flex-row sm:items-start sm:gap-10 sm:text-left">
        <Portrait author={author} />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-4 sm:items-start">
          <div className="max-w-full">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">{author.is_founding ? "Founding Author" : "Author"}</p>
            <Heading className="mt-3 text-balance font-display text-5xl leading-[0.95] tracking-tight [overflow-wrap:anywhere] sm:text-6xl">
              {author.name}
              {author.is_verified ? <VerifiedBadge /> : null}
            </Heading>
            <p className="mt-3 text-sm text-muted">
              {[years, `${books} ${books === 1 ? "book" : "books"} on Booksyde`].filter(Boolean).join(" · ")}
            </p>
          </div>
          {children}
          {paragraphs.length > 0 ? (
            <div className="mt-2 max-w-2xl space-y-4 whitespace-pre-line text-left text-lg leading-relaxed [overflow-wrap:anywhere]">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : null}
          <AuthorLinks own={author.own} />
        </div>
      </section>
    </div>
  );
}

function AuthorLinks({ own }: { own: HeroAuthor["own"] }) {
  const links = [
    ...(own?.website_url ? [{ key: "website", label: "Website", url: own.website_url }] : []),
    ...(own?.newsletter_url ? [{ key: "newsletter", label: "Newsletter", url: own.newsletter_url }] : []),
    ...(own?.socials ?? []),
  ];
  if (!links.length) return null;
  return (
    <ul aria-label="Find them elsewhere" className="flex flex-wrap justify-center gap-2 sm:justify-start">
      {links.map((l) => (
        <li key={l.key}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="inline-block rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            {l.label} <span aria-hidden>↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Portrait({ author }: { author: HeroAuthor }) {
  const initials = author.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <div className="flex shrink-0 flex-col items-center gap-3">
      <div
        aria-hidden
        className="relative grid size-40 place-items-center overflow-hidden rounded-full bg-green font-display text-6xl text-paper shadow-[0_18px_36px_-18px_rgba(31,27,22,0.6)] sm:size-48"
      >
        {initials}
        {/* The portrait sits over the initials, so a photo that fails to load still leaves them. */}
        {author.photo_url ? (
          <Image
            src={author.photo_url}
            alt=""
            fill
            sizes="192px"
            priority
            // Their own upload is already small, and in our storage.
            unoptimized={author.photo_url === author.own?.photo_url}
            className="object-cover object-top"
          />
        ) : null}
      </div>
      {/* Commons photos must name their photographer and licence (see src/lib/author-portrait.ts). */}
      {author.photo_url && author.photo_credit && author.photo_credit_url ? (
        <a
          href={author.photo_credit_url}
          target="_blank"
          rel="noopener noreferrer"
          className="max-w-48 text-center text-[11px] leading-snug text-muted underline-offset-2 hover:text-accent hover:underline"
        >
          Photo: {author.photo_credit}
        </a>
      ) : null}
    </div>
  );
}

/** The one book the author wants readers to start with. */
export function FeaturedBook({ book, author }: { book: AuthorPage["books"][number]; author: string }) {
  return (
    <section aria-label="Featured book" className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
      <Link href={`/books/${book.id}`} className="group flex items-center gap-6 sm:gap-8">
        <span className="block w-28 shrink-0 transition duration-300 group-hover:-translate-y-1 sm:w-36">
          <BookCover title={book.title} author={author} src={book.cover_url} color={book.cover_color} sizes="144px" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-[0.3em] text-accent">Start here</span>
          <span className="mt-2 block text-balance font-display text-3xl leading-tight group-hover:text-accent sm:text-4xl">{book.title}</span>
          <span className="mt-2 block text-sm text-muted">
            {[book.coming ?? book.first_published_year, book.ratings_count > 0 ? `★ ${formatRating(Number(book.avg_rating))}` : null].filter(Boolean).join(" · ")}
          </span>
        </span>
      </Link>
    </section>
  );
}
