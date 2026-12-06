import {
  compactCount,
  type FollowList,
  type FollowPerson,
  getFollowList,
  getFollowRequests,
  getFollowState,
  getProfileByUsername,
} from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { Ornament, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { DEFAULT_INK, inkBorder, inkVars } from "@/lib/inks";
import { createClient } from "@/lib/supabase/server";
import { FollowRequestActions } from "./follow-request-actions";

/*
 * Who follows a reader, and whom they follow. On your own followers page,
 * people asking to follow your private profile wait at the top.
 */

type Params = Promise<{ username: string; list: string }>;

const LISTS: Record<FollowList, { title: string; empty: (first: string, own: boolean) => string }> = {
  followers: {
    title: "Followers",
    empty: (first, own) => (own ? "No followers yet. Share your bookplate and they’ll come." : `Nobody follows ${first} yet.`),
  },
  following: {
    title: "Following",
    empty: (first, own) => (own ? "You aren’t following anyone yet." : `${first} isn’t following anyone yet.`),
  },
};

function isList(value: string): value is FollowList {
  return value === "followers" || value === "following";
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username, list } = await params;
  const handle = decodeURIComponent(username).replace(/^@/, "");
  if (!isList(list)) return {};
  return { title: `${LISTS[list].title} · @${handle}`, robots: { index: false } };
}

export default function FollowListPage({ params }: { params: Params }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <Suspense fallback={<main className="flex-1" />}>
        <FollowListView params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function FollowListView({ params }: { params: Params }) {
  await connection();
  const { username, list } = await params;
  if (!isList(list)) notFound();
  const supabase = await createClient();
  const profile = await getProfileByUsername(supabase, decodeURIComponent(username).replace(/^@/, ""));
  if (!profile) notFound();

  const followState = await getFollowState(supabase, profile.id);
  const isOwn = followState === "self";
  const canSee = !profile.is_private || isOwn || followState === "following";
  const [people, requests] = await Promise.all([
    canSee ? getFollowList(supabase, profile.id, list) : Promise.resolve([]),
    isOwn && list === "followers" ? getFollowRequests(supabase) : Promise.resolve([]),
  ]);
  const name = profile.display_name || profile.username;
  const first = name.split(" ")[0];
  const count = list === "followers" ? profile.followers_count : profile.following_count;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <header className="flex flex-col items-center gap-3 text-center">
        <Link href={`/u/${profile.username}`} className="text-sm text-muted hover:text-accent">
          ← {isOwn ? "Your bookplate" : `${name}’s bookplate`}
        </Link>
        <h1 className="font-display text-5xl leading-none">{LISTS[list].title}</h1>
        <Ornament className="mt-1" />
        <nav className="flex gap-2 text-sm" aria-label="Follow lists">
          {(["followers", "following"] as const).map((l) => (
            <Link
              key={l}
              href={`/u/${profile.username}/${l}`}
              aria-current={l === list ? "page" : undefined}
              className={`rounded-full border px-4 py-1.5 font-semibold transition ${
                l === list ? "border-accent text-accent" : "border-border text-muted hover:border-accent hover:text-accent"
              }`}
            >
              {compactCount(l === "followers" ? profile.followers_count : profile.following_count)} {LISTS[l].title.toLowerCase()}
            </Link>
          ))}
        </nav>
      </header>

      {requests.length > 0 ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
            {requests.length === 1 ? "1 request to follow you" : `${requests.length} requests to follow you`}
          </h2>
          <PeopleList people={requests} sinceLabel="Asked" renderAction={(p) => <FollowRequestActions followerId={p.id} />} />
        </section>
      ) : null}

      {!canSee ? (
        <section className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-8 py-12 text-center">
          <p className="text-5xl" aria-hidden>
            🔒
          </p>
          <h2 className="font-display text-3xl">A private profile</h2>
          <p className="text-muted">
            {first} keeps their {list} to friends. Once they accept your follow, you’ll see who’s here.
          </p>
        </section>
      ) : people.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-muted">
          {count > 0 ? `The ${list} here keep their profiles private.` : LISTS[list].empty(first, isOwn)}
        </p>
      ) : (
        <section className="flex flex-col gap-4">
          {requests.length > 0 ? <h2 className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">{LISTS[list].title}</h2> : null}
          <PeopleList
            people={people}
            sinceLabel={list === "followers" ? "Following since" : "Followed"}
            renderAction={isOwn && list === "followers" ? (p) => <FollowRequestActions followerId={p.id} mode="remove" /> : undefined}
          />
          {people.length < count ? (
            <p className="text-center text-xs text-muted">Some {list} keep their profiles private, so they aren’t listed.</p>
          ) : null}
        </section>
      )}
    </main>
  );
}

function PeopleList({
  people,
  sinceLabel,
  renderAction,
}: {
  people: FollowPerson[];
  sinceLabel: string;
  renderAction?: (person: FollowPerson) => React.ReactNode;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {people.map((p) => {
        const ink = p.theme_color ?? DEFAULT_INK;
        const name = p.display_name || p.username;
        return (
          <li
            key={p.id}
            className={`flex items-center gap-3 rounded-sm border-[3px] border-double bg-[#FBF5E8] p-3 text-ink dark:bg-[#5E4C3B] dark:text-paper ${inkBorder}`}
            style={inkVars(ink)}
          >
            <Link href={`/u/${p.username}`} className="group flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={name} src={p.avatar_url} ink={ink} className="size-11 rounded-full border-2 border-gilt text-xl" />
              <span className="min-w-0">
                <span className="block truncate font-display text-xl leading-tight group-hover:text-accent">{name}</span>
                <span className="block truncate text-xs text-muted">
                  @{p.username}
                  {p.is_private ? " · 🔒" : ""} · {sinceLabel} {dateFormat.format(new Date(p.since))}
                </span>
              </span>
            </Link>
            {renderAction ? <div className="shrink-0">{renderAction(p)}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
