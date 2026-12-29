"use client";

import { deleteMyReview, getMyReadingStatus, getMyReview, OWN_BOOK, upsertReview } from "@booksyde/shared";
import type { ReadingStatus } from "@booksyde/types";
import { useEffect, useState, useTransition } from "react";
import { reviewChanged } from "@/app/books/[id]/actions";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { SHELF_CHANGED_EVENT, type ShelfChangedDetail } from "@/components/shelf-book";
import { createClient } from "@/lib/supabase/client";

type Mine = { rating: number | null; body: string | null; hasSpoilers: boolean };

const WORDS = ["", "Didn't like it", "It was OK", "Liked it", "Really liked it", "Loved it"];

/**
 * Under the shelf button: once a reader has finished a book (or put it down),
 * their stars and an optional note for the margins. Personal, so it loads in
 * the browser, and only for signed-in readers.
 */
export function YourReview({ workId }: { workId: string }) {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<ReadingStatus | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [writing, setWriting] = useState(false);
  const [body, setBody] = useState("");
  const [spoilers, setSpoilers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    const client = createClient();
    client.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user || cancelled) return;
        const [s, r] = await Promise.all([getMyReadingStatus(client, workId), getMyReview(client, workId)]);
        if (cancelled) return;
        setStatus(s);
        if (r) {
          const m = { rating: r.rating === null ? null : Number(r.rating), body: r.body, hasSpoilers: r.has_spoilers };
          setMine(m);
          setRating(m.rating);
          setBody(m.body ?? "");
          setSpoilers(m.hasSpoilers);
        }
        setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workId]);

  // Appear the moment the shelf button above marks the book read.
  useEffect(() => {
    const onChanged = (e: Event) => {
      const { detail } = e as CustomEvent<ShelfChangedDetail>;
      if (detail.workId === workId) setStatus(detail.status);
    };
    window.addEventListener(SHELF_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(SHELF_CHANGED_EVENT, onChanged);
  }, [workId]);

  const finished = status === "read" || status === "did_not_finish";
  if (!ready || (!finished && !mine)) return null;

  async function save(next: { rating: number | null; body: string; hasSpoilers: boolean }) {
    const text = next.body.trim();
    setBusy(true);
    setNote(null);
    try {
      const client = createClient();
      if (next.rating === null && !text) {
        await deleteMyReview(client, workId);
        captureEvent(AnalyticsEvent.BookReviewRemoved, { work_id: workId });
        setMine(null);
      } else {
        await upsertReview(client, {
          workId,
          rating: next.rating ?? undefined,
          body: text || undefined,
          hasSpoilers: text ? next.hasSpoilers : false,
        });
        captureEvent(AnalyticsEvent.BookReviewed, {
          work_id: workId,
          rating: next.rating,
          has_note: Boolean(text),
          first: !mine,
        });
        setMine({ rating: next.rating, body: text || null, hasSpoilers: text ? next.hasSpoilers : false });
      }
      setRating(next.rating);
      setBody(text);
      setWriting(false);
      startTransition(() => reviewChanged(workId));
    } catch (e) {
      setNote(e instanceof Error && e.message === OWN_BOOK ? OWN_BOOK : "That didn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Tap a star to give that many; tap the same star again for half a star less.
  function tapStar(n: number) {
    const next = rating === n ? n - 0.5 : rating === n - 0.5 ? null : n;
    save({ rating: next, body: mine?.body ?? "", hasSpoilers: mine?.hasSpoilers ?? false });
  }

  const shown = rating ?? 0;
  return (
    <div className="mt-4 w-full rounded-2xl border border-border bg-surface p-4 text-left">
      <p className="text-sm font-semibold">{mine?.rating ? "Your rating" : "How was it?"}</p>
      <div className="mt-1 flex items-center gap-3">
        <div className="flex" role="group" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((n) => {
            const fill = shown >= n ? "full" : shown >= n - 0.5 ? "half" : "empty";
            return (
              <button
                key={n}
                type="button"
                disabled={busy}
                onClick={() => tapStar(n)}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                aria-pressed={shown >= n - 0.5}
                className="relative grid size-10 place-items-center text-3xl leading-none transition hover:scale-110 disabled:opacity-60"
              >
                <span className="text-muted/30">★</span>
                {fill !== "empty" ? (
                  <span
                    aria-hidden
                    className="absolute inset-0 grid place-items-center overflow-hidden text-highlight"
                    style={fill === "half" ? { clipPath: "inset(0 50% 0 0)" } : undefined}
                  >
                    ★
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <span className="text-sm text-muted">{rating ? WORDS[Math.ceil(rating)] : null}</span>
      </div>
      {rating ? <p className="mt-1 text-xs text-muted">Tap the same star again for half a star.</p> : null}

      {writing ? (
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save({ rating, body, hasSpoilers: spoilers });
          }}
        >
          <label htmlFor={`review-${workId}`} className="text-sm font-semibold">
            A note in the margins
          </label>
          <textarea
            id={`review-${workId}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            maxLength={20000}
            placeholder="What stayed with you? Other readers will see this on the book's page."
            className="w-full rounded-xl border border-border bg-surface-raised p-3 text-base text-text outline-none placeholder:text-muted focus:ring-2 focus:ring-primary"
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={spoilers} onChange={(e) => setSpoilers(e.target.checked)} className="size-4" />
            It gives away part of the story (hide it behind a spoiler warning)
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || (!body.trim() && rating === null)}
              className="rounded-full bg-primary px-5 py-2 font-semibold text-primary-text transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => {
                setWriting(false);
                setBody(mine?.body ?? "");
                setSpoilers(mine?.hasSpoilers ?? false);
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:text-text"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {mine?.body ? (
            <p className="w-full whitespace-pre-line text-muted line-clamp-3">{mine.body}</p>
          ) : null}
          <button type="button" onClick={() => setWriting(true)} className="font-semibold text-primary hover:underline">
            {mine?.body ? "Edit your note" : "Write a note in the margins"}
          </button>
          {mine ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => save({ rating: null, body: "", hasSpoilers: false })}
              className="text-muted hover:text-text"
            >
              Remove my review
            </button>
          ) : null}
        </div>
      )}
      {note ? (
        <p role="status" className="mt-2 text-sm text-muted">
          {note}
        </p>
      ) : null}
    </div>
  );
}
