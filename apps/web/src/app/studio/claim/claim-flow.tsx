"use client";

import { searchAuthors } from "@booksyde/shared";
import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormError, SubmitButton } from "@/app/(auth)/fields";
import { captureEvent } from "@/components/analytics";
import { VerifiedBadge } from "@/components/verified-badge";
import { AnalyticsEvent } from "@/lib/analytics";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { createClient } from "@/lib/supabase/client";
import { claimAuthor, type StudioFormState } from "../actions";
import { TextArea } from "../text-area";

type Found = { id: string; name: string; works: number; photo_url: string | null; is_verified: boolean };
/** Who they say they are: someone on file, or a new name for us to add. */
type Choice = { author: Found } | { newName: string };

export function ClaimFlow({ initial, founding }: { initial: Found | null; founding: boolean }) {
  const [choice, setChoice] = useState<Choice | null>(initial ? { author: initial } : null);

  // Counted once per visit, whichever way they arrived at an author.
  const started = useRef(false);
  useEffect(() => {
    if (!choice || started.current) return;
    started.current = true;
    captureEvent(AnalyticsEvent.AuthorClaimStarted, {
      author_id: "author" in choice ? choice.author.id : null,
      new_author: !("author" in choice),
    });
  }, [choice]);

  return choice ? <Evidence choice={choice} founding={founding} onBack={() => setChoice(null)} /> : <FindYourself onChoose={setChoice} />;
}

function FindYourself({ onChoose }: { onChoose: (choice: Choice) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; authors: Found[]; failed?: boolean } | null>(null);
  const query = q.trim();

  useEffect(() => {
    if (query.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchAuthors(createClient(), query, 8)
        .then((authors) => !cancelled && setFound({ q: query, authors }))
        .catch(() => !cancelled && setFound({ q: query, authors: [], failed: true }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const ready = query.length >= 2 && found?.q === query;
  return (
    <div className="flex flex-col gap-5">
      <Field
        label="The name you write under"
        name="author-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
        placeholder="Your name or pen name"
        maxLength={120}
      />
      <div aria-live="polite" className="flex flex-col gap-3">
        {query.length >= 2 && !ready ? <p className="text-muted">Looking…</p> : null}
        {ready && found.failed ? <p className="text-muted">We couldn’t search just now. Try again in a moment.</p> : null}
        {ready && found.authors.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {found.authors.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onChoose({ author: a })}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-3 text-left hover:border-accent"
                >
                  <AuthorLine author={a} />
                  <span className="shrink-0 text-sm font-semibold text-accent">This is me</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {ready && !found.failed ? (
          <p className="text-muted">
            {found.authors.length ? "None of these?" : `We don’t have “${query}” yet.`}{" "}
            <button
              type="button"
              onClick={() => onChoose({ newName: query })}
              className="font-semibold text-accent underline underline-offset-4"
            >
              Ask us to add {query}
            </button>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function AuthorLine({ author }: { author: Found }) {
  return (
    <span className="min-w-0">
      <span className="block font-display text-2xl leading-tight">
        {author.name}
        {author.is_verified ? <VerifiedBadge /> : null}
      </span>
      <span className="text-sm text-muted">
        {author.works} {author.works === 1 ? "book" : "books"} on Booksyde
      </span>
    </span>
  );
}

function Evidence({ choice, founding: wanted, onBack }: { choice: Choice; founding: boolean; onBack: () => void }) {
  const [founding, setFounding] = useState(wanted);
  const [state, action] = useActionState<StudioFormState, FormData>(claimAuthor, {});
  // React clears a form's fields after its action runs; keep what they typed when something needs fixing.
  const [values, setValues] = useState<Record<string, string>>("newName" in choice ? { name: choice.newName } : {});
  const field = (name: string) => ({
    name,
    value: values[name] ?? "",
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
    error: state.fieldErrors?.[name],
  });
  const author = "author" in choice ? choice.author : null;

  return (
    <form action={action} onSubmit={submitWithoutReset(action)} noValidate className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4">
        {author ? (
          <AuthorLine author={author} />
        ) : (
          <span className="font-display text-2xl">A new author</span>
        )}
        <button type="button" onClick={onBack} className="shrink-0 text-sm font-semibold text-accent underline underline-offset-4">
          Change
        </button>
      </div>
      {author?.is_verified ? (
        <p className="rounded-xl border border-highlight/50 bg-highlight/10 px-4 py-3 text-sm">
          Someone already looks after this page. If it should be yours, send your claim and tell us why; we’ll look at both.
        </p>
      ) : null}
      <FormError message={state.error} />
      {author ? <input type="hidden" name="authorId" value={author.id} /> : <Field label="The name you write under" maxLength={120} {...field("name")} />}

      <div>
        <h2 className="font-display text-3xl">Show us it’s you</h2>
        <p className="mt-1 text-muted">
          Fill in whatever you have; one good link is often enough. Only the people who check claims at Booksyde see this.
        </p>
      </div>
      <Field label="Your official website" inputMode="url" placeholder="yourname.com" autoCapitalize="none" {...field("website")} />
      <Field label="Your page at your publisher" inputMode="url" autoCapitalize="none" {...field("publisher")} />
      <Field label="A professional email" type="email" autoCapitalize="none" hint="Ideally one listed on your website or at your publisher." {...field("email")} />
      <Field label="A social profile readers know" inputMode="url" placeholder="instagram.com/yourname" autoCapitalize="none" {...field("social")} />
      <TextArea label="Books you’ve written" rows={2} maxLength={1000} hint="Titles or ISBNs, especially any we’re missing." {...field("books")} />
      <TextArea label="Anything else" rows={3} maxLength={2000} hint="How we can check it’s you, or an agent or publicist we could ask." {...field("details")} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="founding"
          checked={founding}
          onChange={(e) => setFounding(e.target.checked)}
          className="mt-1 size-4 shrink-0 accent-[var(--bk-primary)]"
        />
        <span>
          <span className="block font-semibold">I’d like to be a Founding Author</span>
          <span className="block text-sm text-muted">
            For independent and self-published authors joining early. It’s free; we’ll look at it along with your claim.
          </span>
        </span>
      </label>
      <SubmitButton pendingLabel="Sending…">Send my claim</SubmitButton>
    </form>
  );
}
