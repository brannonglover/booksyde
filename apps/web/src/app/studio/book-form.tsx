"use client";

import { type BookLink, uploadRequestCover } from "@booksyde/shared";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormError } from "@/app/(auth)/fields";
import { BookCover } from "@/components/book-cover";
import { shrinkPicture } from "@/lib/shrink-picture";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { createClient } from "@/lib/supabase/client";
import { type BookFormState, saveBookLinks, submitCorrection, submitNewBook } from "./book-actions";
import { LinkRows } from "./link-rows";
import { TextArea } from "./text-area";

const MAX_FILE = 20 * 1024 * 1024;
const button = "min-w-48 self-start rounded-full bg-primary px-6 py-3.5 font-semibold text-primary-text transition hover:opacity-90 disabled:opacity-60";

export type BookValues = {
  title: string;
  subtitle: string;
  description: string;
  release_date: string;
  release_confirmed: boolean;
  isbn_13: string;
  series_name: string;
  series_position: string;
  cover_url: string | null;
};

/** A book's details, to add one we don't have or put right one we do (`workId`). Either way a librarian checks it first. */
export function BookForm({ authorId, authorName, workId, book }: { authorId: string; authorName: string; workId?: string; book?: BookValues }) {
  const [values, setValues] = useState<Record<string, string>>({
    title: book?.title ?? "",
    subtitle: book?.subtitle ?? "",
    description: book?.description ?? "",
    release_date: book?.release_date ?? "",
    release_confirmed: book?.release_confirmed ? "yes" : "no",
    isbn_13: book?.isbn_13 ?? "",
    series_name: book?.series_name ?? "",
    series_position: book?.series_position ?? "",
    note: "",
  });
  const [cover, setCover] = useState<{ file: File; preview: string } | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  // Once it's up, a second try at sending doesn't upload it again.
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.preview)), [cover]);

  const [state, action, pending] = useActionState<BookFormState, FormData>(async (prev, form) => {
    if (cover) {
      try {
        if (uploaded.current?.file !== cover.file) {
          const picture = await shrinkPicture(cover.file, 1600);
          uploaded.current = { file: cover.file, path: await uploadRequestCover(createClient(), authorId, picture) };
        }
        form.set("cover_path", uploaded.current.path);
      } catch (e) {
        console.error("[author studio] uploading a cover failed", e);
        return { error: "We couldn’t upload that cover. Try a JPEG or PNG, or send the rest without it." };
      }
    }
    return workId ? submitCorrection(prev, form) : submitNewBook(prev, form);
  }, {});

  // The form is long, and what's wrong is said at its top.
  const top = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.error || state.held) top.current?.scrollIntoView({ block: "start" });
  }, [state]);

  const field = (name: string) => ({
    name,
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
    error: state.fieldErrors?.[name],
  });

  return (
    <form ref={top} action={action} onSubmit={submitWithoutReset(action)} noValidate className="flex scroll-mt-8 flex-col gap-8">
      <FormError message={state.error} />
      {state.held ? (
        <p role="alert" className="rounded-xl border border-highlight/50 bg-highlight/10 px-4 py-3">
          We already have {state.held.title}.{" "}
          <Link href={`/studio/${authorId}/books/${state.held.id}`} className="font-semibold text-accent underline underline-offset-4">
            Open it to put something right
          </Link>
          .
        </p>
      ) : null}
      <input type="hidden" name="authorId" value={authorId} />
      {workId ? <input type="hidden" name="workId" value={workId} /> : null}

      <div className="grid gap-8 sm:grid-cols-[11rem_1fr]">
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted">Cover</legend>
          {cover ? (
            // A file on their own device, so not one for next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.preview} alt="The cover you’ve chosen" className="aspect-[2/3] w-44 rounded-[3px] object-cover" />
          ) : (
            <BookCover title={values.title || "Your book"} author={authorName} src={book?.cover_url} sizes="176px" className="w-44" />
          )}
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className="self-start rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-text/40 hover:bg-surface"
          >
            {cover || book?.cover_url ? "Choose another" : "Choose a cover"}
          </button>
          <input
            ref={picker}
            type="file"
            accept="image/*"
            hidden
            aria-label="Choose a cover"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // so choosing the same file again still fires
              if (!file) return;
              if (file.size > MAX_FILE) return setCoverError("That image is over 20 MB. Try a smaller one.");
              setCoverError(null);
              setCover({ file, preview: URL.createObjectURL(file) });
            }}
          />
          {coverError ? (
            <p role="alert" className="text-sm text-accent">
              {coverError}
            </p>
          ) : null}
        </fieldset>
        <div className="flex min-w-0 flex-col gap-6">
          <Field label="Title" maxLength={300} {...field("title")} />
          <Field label="Subtitle" maxLength={300} {...field("subtitle")} />
          <TextArea label="Description" rows={7} maxLength={5000} hint="As on the back cover. Leave an empty line between paragraphs." {...field("description")} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Publication date" type="date" min="1400-01-01" max="2100-01-01" {...field("release_date")} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="release_confirmed" className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Is that date settled?
          </label>
          <select
            id="release_confirmed"
            {...{ name: "release_confirmed", value: values.release_confirmed }}
            onChange={(e) => setValues((v) => ({ ...v, release_confirmed: e.target.value }))}
            className="w-full rounded-xl border border-border bg-surface-raised px-4 py-3 text-base text-text"
          >
            <option value="no">Expected, it may move</option>
            <option value="yes">Confirmed</option>
          </select>
        </div>
        <Field label="Series" maxLength={200} {...field("series_name")} />
        <Field label="Number in the series" inputMode="decimal" {...field("series_position")} />
        <Field label="ISBN" inputMode="numeric" hint="If it has one yet." {...field("isbn_13")} />
      </div>

      {workId ? null : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-display text-3xl">Where to buy or preorder</legend>
          <p className="mb-2 text-sm text-muted">Optional. You can change these yourself at any time.</p>
          <LinkRows
            initial={[]}
            errors={Object.fromEntries(Object.entries(state.fieldErrors ?? {}).flatMap(([k, v]) => (k.startsWith("links.") ? [[k.slice(6), v]] : [])))}
          />
        </fieldset>
      )}

      <TextArea
        label="Anything we should know?"
        rows={3}
        maxLength={2000}
        hint={workId ? "Where we can check it helps: your publisher’s page, or a shop’s." : "A link to your publisher’s page or a shop helps us check it."}
        {...field("note")}
      />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Sending…" : workId ? "Send corrections" : "Send to our librarians"}
      </button>
    </form>
  );
}

/** The author's own shop links. These save straight away. */
export function LinksForm({ authorId, workId, links }: { authorId: string; workId: string; links: BookLink[] }) {
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<BookFormState, FormData>(async (prev, form) => {
    const next = await saveBookLinks(prev, form);
    if (next.saved) setDirty(false);
    return next;
  }, {});
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} noValidate className="flex flex-col gap-5">
      <FormError message={state.error} />
      <input type="hidden" name="authorId" value={authorId} />
      <input type="hidden" name="workId" value={workId} />
      <LinkRows initial={links} errors={state.fieldErrors} onChange={() => setDirty(true)} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={button}>
          {pending ? "Saving…" : "Save links"}
        </button>
        <p role="status" className="text-sm text-success">
          {state.saved && !dirty ? "✓ Saved. Readers can see them now." : ""}
        </p>
      </div>
    </form>
  );
}
