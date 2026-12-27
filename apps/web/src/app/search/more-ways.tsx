"use client";

import { AnalyticsEvent, LIBRARIAN_PAUSE_MS, looksLikeDescription, type TipKind, type TipSuggestion, wishFor } from "@booksyde/shared";
import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { captureEvent } from "@/components/analytics";
import type { WiderStacksBook } from "@/lib/catalog";
import { cancelHoldAction, type HoldState, placeHoldAction } from "./actions";
import { RequestSlip } from "./request-slip";

/*
 * What a reader can do when the book isn't here or on Open Library: have our
 * librarian guess it from their description (the search itself), or recommend
 * something when that's what they asked for, or place a
 * hold and we'll keep looking and write when it turns up.
 */

const field =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-text placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

const primary =
  "inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-text transition hover:opacity-90";

function Submit({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-text transition hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? (
        <>
          <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-primary-text/40 border-t-primary-text" />
          {busy}
        </>
      ) : (
        idle
      )}
    </button>
  );
}

function SignInNote({ q, what }: { q: string; what: string }) {
  const next = `/search?q=${encodeURIComponent(q)}`;
  return (
    <p className="mt-4 rounded-xl bg-highlight/10 px-4 py-3 text-sm">
      <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-accent underline underline-offset-4">
        Sign in
      </Link>{" "}
      {what}
    </p>
  );
}

export function MoreWays({ q, signedIn, headline }: { q: string; signedIn: boolean; headline: boolean }) {
  return (
    <section aria-labelledby="more-ways" className={headline ? "mt-12" : "mt-20 border-t border-border pt-12"}>
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">{headline ? "Still not it?" : "Not finding it?"}</p>
      <h2 id="more-ways" className="mt-2 font-display text-4xl leading-none sm:text-5xl">
        Leave it <em className="text-accent">with us</em>
      </h2>
      <p className="mt-3 max-w-xl text-muted">
        Know exactly what it is, but nobody has catalogued it yet? Place a hold and we’ll keep looking. Can’t remember the title? Type what you do
        remember in the search box: the plot, a character, the cover.
      </p>
      <div className="mt-8 max-w-xl">
        <HoldSlip q={q} signedIn={signedIn} />
      </div>
    </section>
  );
}

/* ------------------------------------------------------ Ask the librarian */

type Answer = { status: "idle" } | { status: "asking" } | { status: "sign-in" } | { status: "error"; error: string } | { status: "answered"; kind: TipKind; suggestions: TipSuggestion[] };

/**
 * Puts the search to our librarian (Claude). With `automatic` it asks by
 * itself once the reader stops typing; otherwise it's one tap, for when search
 * found books but not the right one. `tags` are the moods or
 * genres picked. Render it with a key of both: a new search is a new question.
 */
export function Librarian({ q, tags, signedIn, automatic }: { q: string; tags: string[]; signedIn: boolean; automatic: boolean }) {
  const picked = tags.join(",");
  // What it looks like until she says.
  const looksLike: TipKind = wishFor(q) ? "wanting" : "remembering";
  const [answer, setAnswer] = useState<Answer>({ status: automatic ? "asking" : "idle" });
  const asking = useRef<AbortController | null>(null);

  const ask = useCallback(async () => {
    asking.current?.abort();
    const controller = new AbortController();
    asking.current = controller;
    let next: Answer;
    try {
      const res = await fetch("/api/tip-of-tongue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: q, tags: picked ? picked.split(",") : [] }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { kind?: TipKind; suggestions?: TipSuggestion[]; error?: string };
      if (res.status === 401) next = { status: "sign-in" };
      else if (!res.ok || !json.suggestions) next = { status: "error", error: json.error ?? "Our librarian is stumped right now. Try again in a moment." };
      else {
        const kind = json.kind ?? looksLike;
        next = { status: "answered", kind, suggestions: json.suggestions };
        captureEvent(AnalyticsEvent.LibrarianAnswered, {
          query: q,
          tags: picked ? picked.split(",") : [],
          automatic,
          kind,
          suggestions: json.suggestions.length,
        });
      }
    } catch {
      next = { status: "error", error: "We couldn’t reach the librarian. Check your connection and try again." };
    }
    if (!controller.signal.aborted) setAnswer(next);
  }, [q, picked, looksLike, automatic]);

  useEffect(() => {
    // Results follow keystrokes; wait for a pause so half a sentence isn't asked.
    const timer = automatic ? setTimeout(ask, LIBRARIAN_PAUSE_MS) : null;
    return () => {
      if (timer) clearTimeout(timer);
      asking.current?.abort();
    };
  }, [automatic, ask]);

  const askNow = () => {
    setAnswer({ status: "asking" });
    void ask();
  };

  if (answer.status === "idle") {
    return (
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
        <p className="min-w-0 text-sm text-muted">
          <span className="font-display text-2xl leading-tight text-text">Not it?</span>
          <br />
          Describing a book, or after something to read? Our AI librarian can guess which one, or recommend a few.
        </p>
        <button type="button" onClick={askNow} className={primary}>
          Ask the librarian
        </button>
      </div>
    );
  }

  const wanting = (answer.status === "answered" ? answer.kind : looksLike) === "wanting";
  const willDo = wanting ? "will pick some for you." : "will take a guess.";

  return (
    <section aria-labelledby="librarian" className={automatic ? "" : "mt-12"}>
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">
        {wanting ? "Sounds like you’re after something to read" : "Sounds like you’re describing a book"}
      </p>
      <h2 id="librarian" className="mt-2 font-display text-4xl leading-none sm:text-5xl">
        Ask the <em className="text-accent">librarian</em>
      </h2>
      <div aria-live="polite">
        {answer.status === "asking" ? (
          <p className="mt-6 flex items-center gap-3 text-muted">
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-border border-t-accent" />
            Asking the librarian… this can take a few seconds.
          </p>
        ) : answer.status === "sign-in" ? (
          <SignInNote q={q} what={`${signedIn ? "again " : ""}and our librarian ${willDo}`} />
        ) : answer.status === "error" ? (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="text-sm text-accent">{answer.error}</p>
            <button type="button" onClick={askNow} className={primary}>
              Try again
            </button>
          </div>
        ) : (
          <Suggestions kind={answer.kind} suggestions={answer.suggestions} signedIn={signedIn} q={q} />
        )}
      </div>
    </section>
  );
}

function Suggestions({ kind, suggestions, signedIn, q }: { kind: TipKind; suggestions: TipSuggestion[]; signedIn: boolean; q: string }) {
  const wanting = kind === "wanting";
  if (suggestions.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-dashed border-border p-4 text-sm text-muted">
        Nothing comes to mind from that. Add a detail or two to your search (
        {wanting ? "a genre, a mood, a book you loved" : "a character’s name, where it’s set, roughly when you read it"}).
      </p>
    );
  }
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold">
        {wanting ? "You might like… " : "Could it be… "}
        <span className="font-normal text-muted">{wanting ? "(picked by AI)" : "(guesses by AI)"}</span>
      </p>
      <ol className="mt-3 grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
        {suggestions.map((s) => (
          <li key={`${s.title}|${s.author}`} className="flex flex-col gap-2">
            {s.olid || s.workId ? (
              <RequestSlip book={asSlip(s)} />
            ) : (
              <UncataloguedGuess suggestion={s} signedIn={signedIn} q={q} />
            )}
            <p className="px-1 text-sm text-muted">
              {wanting ? null : <Confidence level={s.confidence} />} {s.why}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Confidence({ level }: { level: TipSuggestion["confidence"] }) {
  const label = level === "high" ? "Strong match" : level === "medium" ? "Good fit" : "A guess";
  const tone = level === "high" ? "bg-success/15 text-success" : level === "medium" ? "bg-highlight/15 text-text" : "bg-border/60 text-muted";
  return <span className={`mr-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>;
}

/** A suggestion as the request slip expects it (an Open Library book, or one already on file). */
function asSlip(s: TipSuggestion): WiderStacksBook {
  return {
    olid: s.olid ?? `held-${s.workId}`,
    title: s.title,
    subtitle: null,
    authors: [{ name: s.author, olid: null }],
    year: s.year,
    coverId: s.coverId,
    isbn13: null,
    isbns: [],
    editionCount: 1,
    readers: 0,
    pages: null,
    subjects: [],
    series: null,
    languages: [],
    workId: s.workId,
  };
}

/** Claude knows it, but nobody has catalogued it: offer a hold with the details filled in. */
function UncataloguedGuess({ suggestion: s, signedIn, q }: { suggestion: TipSuggestion; signedIn: boolean; q: string }) {
  const [state, action] = useActionState<HoldState, FormData>(placeHoldAction, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded-2xl border border-dashed border-border p-4">
      {s.year ? <p className="text-xs font-medium tabular-nums text-muted">{s.year}</p> : null}
      <p className="font-display text-2xl leading-tight">{s.title}</p>
      <p className="text-sm">
        <span className="text-muted">by </span>
        <span className="font-medium">{s.author}</span>
      </p>
      <input type="hidden" name="title" value={s.title} />
      <input type="hidden" name="author" value={s.author} />
      <p className="text-sm text-muted">Not catalogued anywhere we can reach yet.</p>
      {state.placed ? (
        <p className="text-sm font-semibold text-success">On hold. We’ll email you when it turns up.</p>
      ) : signedIn ? (
        <div className="flex flex-wrap items-center gap-3">
          <Submit idle="Place a hold" busy="Placing…" />
          {state.error ? <p className="text-sm text-accent">{state.error}</p> : null}
        </div>
      ) : (
        <SignInNote q={q} what="to place a hold on it." />
      )}
    </form>
  );
}

/* ------------------------------------------------------------ Place a hold */

function HoldSlip({ q, signedIn }: { q: string; signedIn: boolean }) {
  const [state, action] = useActionState<HoldState, FormData>(placeHoldAction, {});
  const [cancelled, setCancelled] = useState(false);
  const [cancelling, startCancel] = useTransition();
  const [cancelError, setCancelError] = useState<string | null>(null);
  // Looks like an ISBN: put it in the ISBN box rather than the title.
  const isbnish = /^[\d\s-]{10,17}[\dXx]?$/.test(q.trim());

  if (state.placed && !cancelled) {
    const placed = state.placed;
    return (
      <div className="flex flex-col rounded-2xl border-[3px] border-double border-gilt/70 bg-[#FBF5E8] p-5 text-ink dark:bg-[#5E4C3B] dark:text-paper sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">On hold</p>
        <h3 className="mt-1 font-display text-3xl leading-tight">{placed.title}</h3>
        <p className="mt-3 text-sm leading-relaxed">
          {placed.duplicate ? "You already have a hold on this one. " : ""}
          We’re looking now, and again every day. When it turns up we’ll add it to your Want to read shelf and send you an email.
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-5 text-sm">
          <button
            type="button"
            disabled={cancelling}
            onClick={() =>
              startCancel(async () => {
                const result = await cancelHoldAction(placed.id);
                if (result.error) setCancelError(result.error);
                else setCancelled(true);
              })
            }
            className="rounded-full border border-current/30 px-3.5 py-1.5 font-semibold hover:bg-black/5 disabled:opacity-60"
          >
            {cancelling ? "Cancelling…" : "Cancel hold"}
          </button>
          {cancelError ? <span className="text-accent">{cancelError}</span> : null}
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-dashed border-border p-5 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Place a hold</p>
        <h3 className="mt-1 font-display text-3xl leading-tight">We’ll keep looking</h3>
        <p className="mt-1 text-sm text-muted">
          {cancelled ? "Hold cancelled. " : ""}New releases and indie books often reach the catalogues late. We check every day and email you when it arrives.
        </p>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Title
        <input name="title" required maxLength={300} defaultValue={isbnish || looksLikeDescription(q) || wishFor(q) ? "" : q} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Author
        <input name="author" maxLength={200} placeholder="As it’s written on the cover" className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        <span>
          ISBN <span className="font-normal text-muted">(optional)</span>
        </span>
        <input name="isbn" inputMode="numeric" maxLength={20} defaultValue={isbnish ? q : ""} placeholder="978…" className={field} />
      </label>
      {signedIn ? (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Submit idle="Place a hold" busy="Placing…" />
          {state.error ? <p className="text-sm text-accent">{state.error}</p> : null}
        </div>
      ) : (
        <SignInNote q={q} what="so we know who to tell when it arrives." />
      )}
    </form>
  );
}
