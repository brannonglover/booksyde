import {
  describeFriendRead,
  describeSuggestion,
  findReadersCopy,
  friendName,
  type FriendRead,
  friendReadWhen,
  type FriendsReading,
  getFriendsReading,
  type ReaderSuggestion,
} from "@booksyde/shared";
import Link from "next/link";
import { connection } from "next/server";
import { Avatar } from "@/components/avatar";
import { BookCover } from "@/components/book-cover";
import { FollowButton } from "@/components/follow-button";
import { SectionHeading } from "@/components/site-chrome";
import { Stars } from "@/components/stars";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** What friends are reading, "signed-out" for a visitor, or null if it can't load. Reads the session cookie. */
export async function loadFriendsReading(): Promise<FriendsReading | "signed-out" | null> {
  await connection();
  if (!hasSupabaseEnv) return "signed-out";
  try {
    return (await getFriendsReading(await createClient())) ?? "signed-out";
  } catch {
    return null;
  }
}

/** Home-page section: the latest books from the readers you follow, or a way to find some. */
export function FriendsReadingSection({ numeral, friends }: { numeral: string; friends: FriendsReading }) {
  const now = new Date();
  return (
    <section id="friends" className="flex flex-col gap-8">
      <SectionHeading numeral={numeral}>What your friends are reading</SectionHeading>
      {friends.reads.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {friends.reads.map((read) => (
            <FriendCard key={read.key} read={read} now={now} />
          ))}
        </ul>
      ) : (
        <FindReaders
          followsAnyone={friends.followsAnyone}
          suggestions={friends.suggestions}
          hasOpenClubs={friends.hasOpenClubs}
        />
      )}
    </section>
  );
}

/** The card opens the book; the reader's name, sitting above that link, opens their profile. */
function FriendCard({ read, now }: { read: FriendRead; now: Date }) {
  const { reader, work, author, rating } = read;
  const name = friendName(reader);
  return (
    <li className="group relative flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent/50 hover:bg-surface-raised hover:shadow-[0_14px_30px_-22px_rgba(31,27,22,0.6)]">
      <Link
        href={`/books/${work.id}`}
        aria-label={author ? `${work.title} by ${author}` : work.title}
        className="absolute inset-0 rounded-2xl"
        {...track(AnalyticsEvent.FriendReadClicked, { target: "book" })}
      />
      <BookCover
        title={work.title}
        author={author ?? ""}
        src={work.cover_url}
        color={work.cover_color}
        sizes="80px"
        className="pointer-events-none w-16 shrink-0 sm:w-20"
      />
      <div className="pointer-events-none min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <Link
            href={`/u/${reader.username}`}
            className="pointer-events-auto relative z-10 inline-flex max-w-full items-center gap-2 font-semibold text-text decoration-accent/50 underline-offset-4 hover:text-accent hover:underline"
            {...track(AnalyticsEvent.FriendReadClicked, { target: "reader" })}
          >
            <Avatar name={name} src={reader.avatar_url} ink={reader.theme_color} className="size-6 rounded-full text-sm" />
            <span className="truncate">{name}</span>
          </Link>
          <span>{describeFriendRead(read)}</span>
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-display text-xl leading-tight">{work.title}</h3>
        {author ? <p className="truncate text-sm text-muted">{author}</p> : null}
        <p className="mt-1.5 flex items-center gap-2 text-xs text-muted">
          {rating !== null ? <Stars rating={rating} /> : null}
          {friendReadWhen(read.at, now)}
        </p>
      </div>
    </li>
  );
}

/** A public reader to follow, and what you both read. */
function SuggestedReader({ suggestion }: { suggestion: ReaderSuggestion }) {
  const { reader } = suggestion;
  const name = friendName(reader);
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-surface-raised p-3">
      <Link
        href={`/u/${reader.username}`}
        className="group flex min-w-0 flex-1 items-center gap-3"
        {...track(AnalyticsEvent.FindReadersUsed, { target: "suggestion" })}
      >
        <Avatar name={name} src={reader.avatar_url} ink={reader.theme_color} className="size-10 rounded-full text-xl" />
        <span className="min-w-0">
          <span className="block truncate font-semibold group-hover:text-accent group-hover:underline">{name}</span>
          <span className="line-clamp-2 text-xs text-muted">{describeSuggestion(suggestion)}</span>
        </span>
      </Link>
      <FollowButton userId={reader.id} initial="none" isPrivate={false} compactFor={name} />
    </li>
  );
}

/** Nobody followed yet, or nothing from them lately: follow someone with similar shelves, search for a reader, or meet some in a club if any are open. */
function FindReaders({
  followsAnyone,
  suggestions,
  hasOpenClubs,
}: {
  followsAnyone: boolean;
  suggestions: ReaderSuggestion[];
  hasOpenClubs: boolean;
}) {
  const { title, body } = findReadersCopy(followsAnyone);
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface p-6 sm:p-8">
      <h3 className="font-display text-3xl leading-tight">{title}</h3>
      <p className="mt-1.5 max-w-lg text-muted">{body}</p>
      {suggestions.length ? (
        <div className="mt-6">
          <h4 className="text-sm font-semibold text-muted">Readers with shelves like yours</h4>
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((s) => (
              <SuggestedReader key={s.reader.id} suggestion={s} />
            ))}
          </ul>
        </div>
      ) : null}
      <form
        action="/search"
        className="mt-6 flex max-w-lg items-center gap-2 rounded-full border border-text/20 bg-surface-raised p-1.5 pl-5 focus-within:border-text/40"
      >
        <input
          name="q"
          required
          minLength={2}
          aria-label="Search for a reader by name or username"
          placeholder="A name or @username"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 text-text outline-none placeholder:text-muted"
        />
        <button
          className="shrink-0 rounded-full bg-primary px-5 py-2 font-semibold text-primary-text hover:opacity-90"
          {...track(AnalyticsEvent.FindReadersUsed, { target: "search" })}
        >
          Search
        </button>
      </form>
      {hasOpenClubs ? (
        <p className="mt-4 text-sm text-muted">
          Or{" "}
          <Link
            href="/clubs"
            className="font-semibold text-accent hover:underline"
            {...track(AnalyticsEvent.FindReadersUsed, { target: "clubs" })}
          >
            meet some in a club →
          </Link>
        </p>
      ) : null}
    </div>
  );
}
