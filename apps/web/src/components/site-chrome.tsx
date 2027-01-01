import { countUnreadNotices, getMyProfile } from "@booksyde/shared";
import { christmas, newYear, thanksgiving } from "@booksyde/theme";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccountMenu } from "@/components/account-menu";
import { ClinkingGlasses, FireworkBurst, FireworksStrip } from "@/components/fireworks";
import { Garland, HollySprig } from "@/components/holly";
import { LeafStrip, MapleLeaf } from "@/components/leaves";
import { IdentifyReader } from "@/components/analytics";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { NoticeBell } from "@/components/notice-bell";
import { SiteMenu } from "@/components/site-menu";
import { ThemePicker } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Reads the session cookie, so it streams in behind a Suspense boundary. */
async function AccountArea() {
  // Request-time only: the Supabase client reads the clock, which can't happen while prerendering.
  await connection();
  const supabase = hasSupabaseEnv ? await createClient() : null;
  const profile = supabase
    ? await getMyProfile(supabase).catch(() => null)
    : null;
  if (profile && supabase) {
    // From the session token already in hand, so no extra trip to the auth server.
    const { data } = await supabase.auth
      .getClaims()
      .catch(() => ({ data: null }));
    const email =
      typeof data?.claims.email === "string" ? data.claims.email : undefined;
    // Their own row only: admins could count everyone's.
    const [{ count: managed }, unread] = await Promise.all([
      supabase.from("author_managers").select("author_id", { count: "exact", head: true }).eq("user_id", profile.id),
      countUnreadNotices(supabase),
    ]);
    return (
      <>
        <IdentifyReader
          userId={profile.id}
          username={profile.username}
          email={email}
        />
        <NoticeBell key={unread} unread={unread} />
        <AccountMenu profile={profile} isAuthor={Boolean(managed)} adminHref={profile.role === "admin" ? "/admin" : profile.role === "librarian" ? "/admin/books" : null} />
      </>
    );
  }
  return (
    <>
      <IdentifyReader userId={null} />
      <Link
        className="whitespace-nowrap rounded-full px-2.5 py-2 hover:bg-surface sm:px-4"
        href="/sign-in"
      >
        Sign in
      </Link>
      <Link
        className="whitespace-nowrap rounded-full bg-primary px-3.5 py-2 text-primary-text hover:opacity-90 sm:px-4"
        href="/sign-up"
        {...track(AnalyticsEvent.JoinFreeClicked, { location: "header" })}
      >
        Join free
      </Link>
    </>
  );
}

/** `showSearch={false}` on pages that already have a search box of their own. */
export function SiteHeader({ showSearch = true }: { showSearch?: boolean }) {
  return (
    <>
      <header className="border-b border-border">
        {/* December: a thin green-and-gilt ribbon along the top of the page, like the ribbon on a gift. */}
        {/* November: the same rule in harvest rust and amber. */}
        <div aria-hidden className="hidden thanksgiving:block">
          <div className="h-[3px] bg-[#8A3B1E]" />
          <div className="h-px bg-[#D9A441]/80" />
        </div>
        <div aria-hidden className="hidden christmas:block">
          <div className="h-[3px] bg-green" />
          <div className="h-px bg-gilt/70" />
        </div>
        {/* New Year: midnight blue and champagne gold. */}
        <div aria-hidden className="hidden newyear:block">
          <div className="h-[3px] bg-[#2B3F6B]" />
          <div className="h-px bg-[#D9B25F]" />
        </div>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-[1.7rem] leading-none sm:gap-3 sm:text-3xl">
            <Wordmark />
            {/* New Year: a toast beside the logo. Left out on phones too narrow
                for it, which is sooner on pages with the search button. */}
            <ClinkingGlasses
              className={`hidden shrink-0 text-[2.1rem] text-text sm:text-[2.6rem] ${showSearch ? "min-[410px]:newyear:block" : "min-[360px]:newyear:block"}`}
            />
          </Link>
          <nav className="flex items-center gap-0.5 text-sm font-semibold sm:gap-2">
            <Link
              className="hidden rounded-full px-4 py-2 hover:bg-surface sm:inline-block"
              href="/discover"
              {...track(AnalyticsEvent.DiscoverClicked, { location: "header" })}
            >
              Discover
            </Link>
            <Link
              className="hidden rounded-full px-4 py-2 hover:bg-surface sm:inline-block"
              href="/clubs"
              {...track(AnalyticsEvent.ClubsClicked, { location: "header" })}
            >
              Clubs
            </Link>
            <SiteMenu />
            {showSearch && (
              <Link
                href="/search"
                aria-label="Search the catalogue"
                title="Search the catalogue"
                className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-text"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              </Link>
            )}
            <Suspense
              fallback={
                <span
                  aria-hidden
                  className="ml-1 h-9 w-24 animate-pulse rounded-full bg-border/50"
                />
              }
            >
              <AccountArea />
            </Suspense>
          </nav>
        </div>
      </header>
      {/* December: a garland hung along the foot of the header, swagged between little bows. It
        takes its own room (the page starts below it), so it never hangs over the page's words. */}
      <Garland className="relative -mt-[10px]" />
      {/* November: fallen leaves along the foot of the header, likewise in their own room. */}
      <LeafStrip className="mt-1" />
      {/* New Year: fireworks and confetti, likewise. */}
      <FireworksStrip className="mt-1" />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative border-t border-border">
      {/* Hangs into the footer's own padding (pt-20 in December), clear of its words. */}
      <Garland className="absolute inset-x-0 top-[-10px]" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 christmas:pt-20 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1">
          <Wordmark className="self-start text-2xl text-text" />
          <span className="italic">
            &copy; Booksyde. Set in Instrument Serif &amp; Plus Jakarta Sans. Made for readers.
            <span className="hidden thanksgiving:inline"> {thanksgiving.greeting}</span>
            <span className="hidden christmas:inline">
              {" "}
              {christmas.greeting}
            </span>
            <span className="hidden newyear:inline"> {newYear.greeting}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <nav aria-label="Help" className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/authors" className="hover:text-text">
              For authors
            </Link>
            <Link href="/support" className="hover:text-text">
              Help &amp; support
            </Link>
            <Link href="/privacy" className="hover:text-text">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-text">
              Terms &amp; rules
            </Link>
          </nav>
          <ThemePicker />
        </div>
      </div>
    </footer>
  );
}

/** The fleuron between two gilt rules; a maple leaf, a sprig of holly or a firework in season. */
export function Ornament({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`flex items-center gap-3 text-highlight ${className}`}
    >
      <span className="h-px w-10 bg-current opacity-60" />
      <span className="text-lg leading-none christmas:hidden newyear:hidden thanksgiving:hidden">❦</span>
      <MapleLeaf className="hidden -rotate-12 text-[1.4rem] text-accent thanksgiving:block" />
      <HollySprig className="hidden text-[1.35rem] christmas:block" />
      <FireworkBurst className="hidden text-[1.6rem] newyear:block" />
      <span className="h-px w-10 bg-current opacity-60" />
    </div>
  );
}

export function SectionHeading({
  numeral,
  children,
  aside,
  as: Tag = "h2",
}: {
  numeral: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
      <Tag className="font-display text-4xl leading-none sm:text-5xl">
        <span className="mr-3 text-2xl italic text-highlight sm:text-3xl">
          {numeral}.
        </span>
        {children}
      </Tag>
      {aside}
    </div>
  );
}
