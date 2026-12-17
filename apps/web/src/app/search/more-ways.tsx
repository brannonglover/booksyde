"use client";

import type { TipSuggestion } from "@booksyde/shared";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import type { WiderStacksBook } from "@/lib/catalog";
import { askTipAction, cancelHoldAction, type HoldState, placeHoldAction, type TipState } from "./actions";
import { RequestSlip } from "./request-slip";

/*
 * What a reader can do when the book isn't here or on Open Library:
 * describe it to our librarian (Tip of my tongue), or place a hold and we'll
 * keep looking and write when it turns up.
 */

const field =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-text placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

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
        Ask the <em className="text-accent">librarian</em>
      </h2>
      <p className="mt-3 max-w-xl text-muted">
        Can’t remember the title? Describe it. Know exactly what it is, but nobody has catalogued it yet? Place a hold and we’ll keep looking.
      </p>
      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <TipOfTongue q={q} signedIn={signedIn} />
        <HoldSlip q={q} signedIn={signedIn} />
      </div>
    </section>
  );
}

/* ------------------------------------------------------- Tip of my tongue */

function TipOfTongue({ q, signedIn }: { q: string; signedIn: boolean }) {
  const [state, action] = useActionState<TipState, FormData>(askTipAction, {});
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Tip of my tongue</p>
      <h3 className="mt-1 font-display text-3xl leading-tight">Describe it and we’ll guess</h3>
      <form action={action} className="mt-4 flex flex-col gap-3">
        <label htmlFor="tip-description" className="sr-only">
          What do you remember about the book?
        </label>
        <textarea
          id="tip-description"
          name="description"
          rows={3}
          maxLength={1000}
          required
          defaultValue={state.description ?? ""}
          placeholder="A girl finds a door in a library that opens onto other years. Blue cover, came out a couple of years ago…"
          className={`${field} resize-y`}
        />
        <p className="text-xs text-muted">Characters, plot, setting, the cover, when you read it: anything helps.</p>
        {signedIn ? (
          <div className="flex flex-wrap items-center gap-3">
            <Submit idle="Find my book" busy="Thinking…" />
            {state.error ? <p className="text-sm text-accent">{state.error}</p> : null}
          </div>
        ) : null}
      </form>
      {signedIn ? null : <SignInNote q={q} what="and our librarian will take a guess." />}
      {state.suggestions ? <Suggestions suggestions={state.suggestions} signedIn={signedIn} q={q} /> : null}
    </div>
  );
}

function Suggestions({ suggestions, signedIn, q }: { suggestions: TipSuggestion[]; signedIn: boolean; q: string }) {
  if (suggestions.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-dashed border-border p-4 text-sm text-muted">
        Nothing comes to mind from that. Add a detail or two (a character’s name, where it’s set, roughly when you read it) and try again.
      </p>
    );
  }
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold">Could it be…</p>
      <ol className="mt-3 flex flex-col gap-4">
        {suggestions.map((s) => (
          <li key={`${s.title}|${s.author}`} className="flex flex-col gap-2">
            {s.olid || s.workId ? (
              <RequestSlip book={asSlip(s)} />
            ) : (
              <UncataloguedGuess suggestion={s} signedIn={signedIn} q={q} />
            )}
            <p className="px-1 text-sm text-muted">
              <Confidence level={s.confidence} /> {s.why}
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
        <input name="title" required maxLength={300} defaultValue={isbnish ? "" : q} className={field} />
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
