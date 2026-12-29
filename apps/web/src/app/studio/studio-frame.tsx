import { type AuthorPage, authorPath, type MyAuthor } from "@booksyde/shared";
import Link from "next/link";
import { VerifiedBadge } from "@/components/verified-badge";
import { AuthorSwitcher } from "./author-switcher";

const SECTIONS = [
  { key: "", label: "Overview" },
  { key: "/profile", label: "Profile" },
  { key: "/books", label: "My books" },
  { key: "/announcements", label: "Announcements" },
] as const;

/** Author Studio's heading, sections and author switcher, around whichever section is open. */
export function StudioFrame({
  author,
  authors,
  section,
  children,
}: {
  author: AuthorPage;
  authors: MyAuthor[];
  section: (typeof SECTIONS)[number]["key"];
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Author Studio</p>
          <h1 className="mt-3 text-balance font-display text-5xl leading-none sm:text-6xl">
            {author.name}
            <VerifiedBadge />
          </h1>
        </div>
        {authors.length > 1 ? <AuthorSwitcher authors={authors} current={author.id} section={section} /> : null}
      </header>
      <nav aria-label="Author Studio" className="mb-10 mt-8 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border text-sm font-semibold">
        {SECTIONS.map((s) => (
          <Link
            key={s.key}
            href={`/studio/${author.id}${s.key}`}
            aria-current={s.key === section ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-4 py-3 ${
              s.key === section ? "border-accent text-text" : "border-transparent text-muted hover:text-text"
            }`}
          >
            {s.label}
          </Link>
        ))}
        <Link href={authorPath(author)} className="ml-auto whitespace-nowrap px-4 py-3 text-muted hover:text-text">
          View public page →
        </Link>
      </nav>
      {children}
    </>
  );
}

export function StudioSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-3 w-28 animate-pulse rounded bg-border/60" />
      <div className="mt-4 h-14 w-2/3 animate-pulse rounded bg-border/60" />
      <div className="mt-10 h-72 animate-pulse rounded-2xl bg-border/40" />
    </div>
  );
}
