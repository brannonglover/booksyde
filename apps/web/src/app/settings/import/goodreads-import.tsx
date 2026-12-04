"use client";

import {
  GOODREADS_BATCH_SIZE,
  type GoodreadsBook,
  goodreadsSearchTitle,
  importPace,
  importTimeLeft,
  NotAGoodreadsExportError,
  parseGoodreadsExport,
  READING_STATUS_LABELS,
} from "@booksyde/shared";
import type { ReadingStatus } from "@booksyde/types";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clearImport, loadImport, type SavedImport, saveImport } from "@/lib/saved-import";
import { importGoodreadsBatch, type RowOutcome } from "./actions";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const statusOrder: ReadingStatus[] = ["read", "reading", "want_to_read", "did_not_finish"];

type Outcomes = (RowOutcome | null)[];
type Phase =
  | { kind: "pick"; error?: string }
  | { kind: "review"; fileName: string; books: GoodreadsBook[] }
  | { kind: "importing"; books: GoodreadsBook[]; outcomes: Outcomes; secondsLeft: number }
  | { kind: "finished"; books: GoodreadsBook[]; outcomes: Outcomes; stopped: string | null };

const doneCount = (outcomes: Outcomes) => outcomes.filter((o) => o !== null).length;

/** Upload a Goodreads export, check what's in it, then shelve it batch by batch. Progress is kept, so it can be left and resumed. */
export function GoodreadsImport({ username }: { username: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const [includeReviews, setIncludeReviews] = useState(true);
  const [saved, setSaved] = useState<SavedImport | null>(null);
  const cancelled = useRef(false);
  const fileName = useRef("");

  // An import left part-way, in this browser: offer to carry on.
  useEffect(() => {
    loadImport().then((found) => {
      if (found && doneCount(found.outcomes) < found.books.length) setSaved(found);
    });
  }, []);

  async function readFile(file: File) {
    if (file.size > MAX_FILE_BYTES) return setPhase({ kind: "pick", error: "That file is larger than any Goodreads export we’ve seen." });
    try {
      const books = parseGoodreadsExport(await file.text());
      if (!books.length) return setPhase({ kind: "pick", error: "That export has no books in it." });
      setPhase({ kind: "review", fileName: file.name, books });
    } catch (e) {
      setPhase({
        kind: "pick",
        error: e instanceof NotAGoodreadsExportError ? `${e.message} It should be named something like goodreads_library_export.csv.` : "We couldn’t read that file.",
      });
    }
  }

  /** Shelve every book whose outcome is still empty (or, with `retry`, couldn't be checked last time). */
  async function run(books: GoodreadsBook[], start: Outcomes, reviews: boolean, { retry = false } = {}) {
    cancelled.current = false;
    setSaved(null);
    const outcomes: Outcomes = start.map((o) => (retry && o === "error" ? null : o));
    const pending = outcomes.flatMap((o, i) => (o === null ? [i] : []));
    const timings: { rows: number; seconds: number }[] = [];
    const remaining = () => outcomes.filter((o) => o === null).length;
    const save = () => saveImport({ fileName: fileName.current, books, includeReviews: reviews, outcomes, savedAt: Date.now() });
    let stopped: string | null = null;
    setPhase({ kind: "importing", books, outcomes: [...outcomes], secondsLeft: remaining() * importPace(timings) });
    await save();

    for (let at = 0; at < pending.length; at += GOODREADS_BATCH_SIZE) {
      if (cancelled.current) {
        stopped = "You paused the import. Everything above is shelved; come back to this page any time to carry on.";
        break;
      }
      const indices = pending.slice(at, at + GOODREADS_BATCH_SIZE);
      const batch = indices.map((i) => books[i]);
      const began = performance.now();
      let result = await importGoodreadsBatch({ books: batch, includeReviews: reviews }).catch(() => null);
      if (!result || (!result.ok && result.error === "failed")) {
        result = await importGoodreadsBatch({ books: batch, includeReviews: reviews }).catch(() => null);
      }
      if (result && !result.ok && (result.error === "signed-out" || result.error === "unavailable")) {
        stopped =
          result.error === "signed-out"
            ? "You were signed out partway through. Sign in and come back to this page to carry on: books already shelved are kept."
            : "Adding books to the catalogue isn’t switched on here, so the import can’t run.";
        break;
      }
      const rows = result?.ok ? result.rows.map((r) => r.outcome) : batch.map(() => "error" as const);
      indices.forEach((i, n) => (outcomes[i] = rows[n]));
      timings.push({ rows: indices.length, seconds: (performance.now() - began) / 1000 });
      await save();
      setPhase({ kind: "importing", books, outcomes: [...outcomes], secondsLeft: remaining() * importPace(timings) });
    }
    if (!stopped) await clearImport();
    setPhase({ kind: "finished", books, outcomes, stopped });
  }

  if (phase.kind === "pick" && saved) {
    const done = doneCount(saved.outcomes);
    const left = saved.books.length - done;
    return (
      <section className="flex flex-col gap-6">
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{saved.fileName || "Your Goodreads export"}</p>
          <p className="mt-2 font-display text-4xl leading-tight">Pick up where you left off</p>
          <p className="mt-3 text-muted">
            {done.toLocaleString()} of {saved.books.length.toLocaleString()} books done. The other {left.toLocaleString()} take{" "}
            {importTimeLeft(left * importPace([]))}.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                fileName.current = saved.fileName;
                setIncludeReviews(saved.includeReviews);
                run(saved.books, saved.outcomes, saved.includeReviews);
              }}
              className="rounded-full bg-primary px-8 py-3.5 font-semibold text-primary-text transition hover:opacity-90"
            >
              Carry on
            </button>
            <button
              type="button"
              onClick={() => {
                clearImport();
                setSaved(null);
              }}
              className="rounded-full px-5 py-3 font-semibold text-muted hover:text-text"
            >
              Start over with a new file
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (phase.kind === "pick") return <Picker error={phase.error} onFile={readFile} />;

  if (phase.kind === "review") {
    const { books } = phase;
    const byStatus = statusOrder.map((s) => [s, books.filter((b) => b.status === s).length] as const).filter(([, n]) => n);
    const ratings = books.filter((b) => b.rating).length;
    const reviews = books.filter((b) => b.review).length;
    const shelves = [...new Set(books.flatMap((b) => b.shelves))];
    return (
      <section className="flex flex-col gap-8">
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{phase.fileName}</p>
          <p className="mt-2 font-display text-4xl leading-tight">
            {books.length.toLocaleString()} {books.length === 1 ? "book" : "books"} ready to shelve
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {byStatus.map(([status, n]) => (
              <div key={status} className="rounded-xl bg-surface-raised p-4">
                <dt className="text-sm text-muted">{READING_STATUS_LABELS[status]}</dt>
                <dd className="mt-1 font-display text-3xl">{n.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-muted">
            {ratings.toLocaleString()} {ratings === 1 ? "rating" : "ratings"} and {reviews.toLocaleString()} {reviews === 1 ? "review" : "reviews"}
            {shelves.length ? (
              <>
                {", plus "}
                {shelves.length === 1 ? "your shelf" : `${shelves.length} shelves:`}{" "}
                <span className="text-text">{shelves.slice(0, 6).join(", ")}</span>
                {shelves.length > 6 ? "…" : ""}
              </>
            ) : null}
            .
          </p>
        </div>

        {ratings || reviews ? (
          <label className="flex cursor-pointer items-start gap-4 rounded-2xl border border-border bg-surface p-5">
            <input
              type="checkbox"
              checked={includeReviews}
              onChange={(e) => setIncludeReviews(e.target.checked)}
              className="mt-1 size-5 accent-[var(--bk-primary)]"
            />
            <span>
              <span className="block font-semibold">Bring my ratings and reviews</span>
              <span className="text-sm text-muted">
                They show on each book’s page like any other review here, unless your profile is private. Books you’ve already reviewed on Booksyde keep
                your Booksyde review.
              </span>
            </span>
          </label>
        ) : null}

        <p className="text-sm text-muted">
          Books already on your Booksyde shelves stay where they are; we only fill in dates they’re missing. Books we don’t have yet are fetched from
          Open Library and Google Books, so {books.length > 200 ? "this one" : "it"} takes {importTimeLeft(books.length * importPace([]))}.
          {books.length > 200 ? " You can leave this page and come back: it carries on from where it stopped." : ""}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => {
              fileName.current = phase.fileName;
              run(books, books.map(() => null), includeReviews);
            }}
            className="rounded-full bg-primary px-8 py-3.5 font-semibold text-primary-text shadow-[0_10px_24px_-14px_rgba(31,27,22,0.7)] transition hover:opacity-90"
          >
            Shelve {books.length.toLocaleString()} {books.length === 1 ? "book" : "books"}
          </button>
          <button type="button" onClick={() => setPhase({ kind: "pick" })} className="rounded-full px-5 py-3 font-semibold text-muted hover:text-text">
            Choose a different file
          </button>
        </div>
      </section>
    );
  }

  if (phase.kind === "importing") {
    const { books, outcomes, secondsLeft } = phase;
    const done = doneCount(outcomes);
    const pct = Math.round((done / books.length) * 100);
    const next = outcomes.indexOf(null);
    const current = books[next === -1 ? books.length - 1 : next];
    return (
      <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8" aria-live="polite">
        <p className="font-display text-4xl leading-tight">Shelving your books…</p>
        <div
          className="mt-6 h-3 overflow-hidden rounded-full bg-border/60"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={books.length}
          aria-valuenow={done}
          aria-label="Import progress"
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-4 text-sm text-muted">
          <span className="min-w-0 truncate">
            Looking for <em className="text-text">{goodreadsSearchTitle(current.title)}</em>
          </span>
          <span className="shrink-0 tabular-nums">
            {done.toLocaleString()} / {books.length.toLocaleString()}
          </span>
        </div>
        <p className="mt-6 font-semibold">{importTimeLeft(secondsLeft).replace(/^./, (c) => c.toUpperCase())} left.</p>
        <p className="mt-1 text-sm text-muted">
          You can leave this page: it pauses while you’re away, and picks up where it stopped when you come back here.
        </p>
        <button
          type="button"
          onClick={() => (cancelled.current = true)}
          className="mt-4 rounded-full border border-border px-5 py-2 text-sm font-semibold text-muted hover:text-text"
        >
          Pause after this batch
        </button>
      </section>
    );
  }

  return (
    <Summary
      {...phase}
      username={username}
      onAgain={() => setPhase({ kind: "pick" })}
      onRetry={() => run(phase.books, phase.outcomes, includeReviews, { retry: true })}
      onResume={() => run(phase.books, phase.outcomes, includeReviews)}
    />
  );
}

function Picker({ error, onFile }: { error?: string; onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  return (
    <section className="flex flex-col gap-8">
      <ol className="grid gap-4 sm:grid-cols-3">
        {[
          <>
            On Goodreads, open{" "}
            <a href="https://www.goodreads.com/review/import" target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">
              Import and export
            </a>{" "}
            (under My Books).
          </>,
          <>
            Press <strong>Export Library</strong>, wait a moment, then download the file it makes.
          </>,
          <>
            Drop that <span className="font-mono text-sm">.csv</span> file here.
          </>,
        ].map((step, i) => (
          <li key={i} className="rounded-2xl border border-border bg-surface p-5">
            <span className="font-display text-3xl text-accent">{i + 1}</span>
            <p className="mt-2 text-sm leading-relaxed">{step}</p>
          </li>
        ))}
      </ol>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) onFile(file);
        }}
        className={`flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
          dragging ? "border-primary bg-highlight/10" : "border-border bg-surface-raised"
        }`}
      >
        <p className="font-display text-3xl">Drop your Goodreads export</p>
        <p className="mt-1 text-muted">goodreads_library_export.csv</p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="mt-6 rounded-full bg-primary px-6 py-3 font-semibold text-primary-text transition hover:opacity-90"
        >
          Choose file
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label="Goodreads export file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onFile(file);
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-accent">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function Summary({
  books,
  outcomes,
  stopped,
  username,
  onAgain,
  onRetry,
  onResume,
}: {
  books: GoodreadsBook[];
  outcomes: Outcomes;
  stopped: string | null;
  username: string;
  onAgain: () => void;
  onRetry: () => void;
  onResume: () => void;
}) {
  const count = (...kinds: RowOutcome[]) => outcomes.filter((o) => o !== null && kinds.includes(o)).length;
  const added = count("added");
  const already = count("updated", "unchanged");
  const unchecked = count("error");
  const left = outcomes.filter((o) => o === null).length;
  const missing = outcomes.flatMap((o, i) => (o === "not_found" || o === "error" ? [books[i]] : []));

  return (
    <section className="flex flex-col gap-8">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <p className="font-display text-4xl leading-tight">
          {added ? `${added.toLocaleString()} ${added === 1 ? "book" : "books"} shelved` : stopped ? "Import paused" : "All caught up"}
        </p>
        {stopped ? <p className="mt-3 text-accent">{stopped}</p> : null}
        {unchecked ? (
          <p className="mt-3 text-muted">
            {unchecked.toLocaleString()} {unchecked === 1 ? "book" : "books"} couldn’t be checked just now (the book sources were busy), so{" "}
            {unchecked === 1 ? "it’s" : "they’re"} in the list below. Trying again usually finds them.
          </p>
        ) : null}
        <dl className="mt-6 grid grid-cols-3 gap-4">
          {[
            ["Newly shelved", added],
            ["Already here", already],
            ["Not found", missing.length],
          ].map(([label, n]) => (
            <div key={label} className="rounded-xl bg-surface-raised p-4">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 font-display text-3xl">{n.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-4">
          {stopped && left ? (
            <button type="button" onClick={onResume} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text transition hover:opacity-90">
              Carry on with the other {left.toLocaleString()}
            </button>
          ) : null}
          {unchecked && !left ? (
            <button type="button" onClick={onRetry} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-text transition hover:opacity-90">
              Try {unchecked === 1 ? "it" : `those ${unchecked.toLocaleString()}`} again
            </button>
          ) : null}
          <Link
            href={`/u/${username}`}
            className={
              (stopped && left) || unchecked
                ? "rounded-full border border-border px-6 py-3 font-semibold transition hover:bg-surface-raised"
                : "rounded-full bg-primary px-6 py-3 font-semibold text-primary-text transition hover:opacity-90"
            }
          >
            See your shelves
          </Link>
          <button type="button" onClick={onAgain} className="rounded-full px-5 py-3 font-semibold text-muted hover:text-text">
            Import another file
          </button>
        </div>
      </div>

      {missing.length ? (
        <div>
          <h2 className="font-display text-3xl">We couldn’t find these</h2>
          <p className="mt-1 text-muted">Search for them by hand, or add them to the catalogue from the search page.</p>
          <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface">
            {missing.map((b, i) => {
              const title = goodreadsSearchTitle(b.title);
              return (
                <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{title}</span>
                    {b.author ? <span className="block truncate text-sm text-muted">{b.author}</span> : null}
                  </span>
                  <Link
                    href={`/search?q=${encodeURIComponent(b.author ? `${title} ${b.author}` : title)}`}
                    className="shrink-0 text-sm font-semibold text-accent hover:underline"
                  >
                    Search →
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
