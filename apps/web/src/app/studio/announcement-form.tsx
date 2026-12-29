"use client";

import { ANNOUNCEMENT_KINDS, MAX_ANNOUNCEMENT, uploadAnnouncementPicture } from "@booksyde/shared";
import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormError } from "@/app/(auth)/fields";
import { shrinkPicture } from "@/lib/shrink-picture";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { createClient } from "@/lib/supabase/client";
import { type AnnouncementFormState, removeAnnouncement, submitAnnouncement } from "./announcement-actions";
import { TextArea } from "./text-area";

const MAX_FILE = 20 * 1024 * 1024;
const primary = "min-w-40 rounded-full bg-primary px-6 py-3.5 font-semibold text-primary-text transition hover:opacity-90 disabled:opacity-60";
const quiet = "rounded-full border border-border px-6 py-3.5 font-semibold hover:border-text/40 hover:bg-surface disabled:opacity-60";
const select = "w-full rounded-xl border border-border bg-surface-raised px-4 py-3 text-base text-text outline-none focus:border-text/40 focus:ring-4 focus:ring-highlight/20";
const label = "text-xs font-semibold uppercase tracking-[0.18em] text-muted";

export type AnnouncementValues = {
  id: string;
  kind: string;
  title: string;
  body: string;
  work_id: string;
  link_url: string;
  image_path: string | null;
  image_url: string | null;
  published: boolean;
};

/** An update to write (nothing passed) or change. A draft can be saved for later; one that's out is changed where it stands. */
export function AnnouncementForm({
  authorId,
  books,
  announcement,
}: {
  authorId: string;
  books: { id: string; title: string }[];
  announcement?: AnnouncementValues;
}) {
  const [values, setValues] = useState<Record<string, string>>({
    kind: announcement?.kind ?? "update",
    title: announcement?.title ?? "",
    body: announcement?.body ?? "",
    work_id: announcement?.work_id ?? "",
    link_url: announcement?.link_url ?? "",
  });
  // The picture as it stands: the saved one, a new file, or none.
  const [picture, setPicture] = useState<{ path: string } | { file: File } | null>(announcement?.image_path ? { path: announcement.image_path } : null);
  const [preview, setPreview] = useState<string | null>(announcement?.image_url ?? null);
  const [pictureError, setPictureError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  // Once it's up, a second try at saving doesn't upload it again.
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  useEffect(() => () => void (preview?.startsWith("blob:") && URL.revokeObjectURL(preview)), [preview]);

  const [state, action, pending] = useActionState<AnnouncementFormState, FormData>(async (prev, form) => {
    if (picture && "file" in picture) {
      try {
        if (uploaded.current?.file !== picture.file) {
          const small = await shrinkPicture(picture.file, 1600);
          uploaded.current = { file: picture.file, path: await uploadAnnouncementPicture(createClient(), authorId, small) };
        }
        form.set("image_path", uploaded.current.path);
      } catch (e) {
        console.error("[author studio] uploading a picture failed", e);
        return { ...prev, fieldErrors: undefined, error: "We couldn’t upload that picture. Try a JPEG or PNG, or go without it." };
      }
    } else if (picture) form.set("image_path", picture.path);
    return submitAnnouncement(prev, form);
  }, {});

  const top = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.error) top.current?.scrollIntoView({ block: "start" });
  }, [state]);

  const field = (name: string) => ({
    name,
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
    error: state.fieldErrors?.[name],
  });

  return (
    <form ref={top} action={action} onSubmit={submitWithoutReset(action)} noValidate className="flex max-w-2xl scroll-mt-8 flex-col gap-6">
      <FormError message={state.error} />
      <input type="hidden" name="authorId" value={authorId} />
      <input type="hidden" name="id" value={announcement?.id ?? state.id ?? ""} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="kind" className={label}>
            What kind of news?
          </label>
          <select id="kind" className={select} name="kind" value={values.kind} onChange={field("kind").onChange}>
            {ANNOUNCEMENT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="work_id" className={label}>
            About a book? (optional)
          </label>
          <select id="work_id" className={select} name="work_id" value={values.work_id} onChange={field("work_id").onChange}>
            <option value="">No, or more than one</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Field label="Title (optional)" maxLength={120} {...field("title")} />
      <TextArea
        label="What’s the news?"
        rows={8}
        maxLength={MAX_ANNOUNCEMENT}
        hint="Leave an empty line between paragraphs."
        aside={<span className="text-xs tabular-nums text-muted">{values.body.length.toLocaleString("en-US")} / 3,000</span>}
        {...field("body")}
      />
      <Field label="Link (optional)" type="url" inputMode="url" placeholder="https://" hint="Tickets, a preorder page, the full story." {...field("link_url")} />

      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className={`mb-1.5 ${label}`}>Picture (optional)</legend>
        {preview ? (
          // Their own file, or already small in our storage: nothing for next/image to do.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="The picture you’ve chosen" className="max-h-80 self-start rounded-xl border border-border object-contain" />
        ) : null}
        <div className="flex gap-2">
          <button type="button" onClick={() => picker.current?.click()} className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-text/40 hover:bg-surface">
            {preview ? "Choose another" : "Choose a picture"}
          </button>
          {preview ? (
            <button
              type="button"
              onClick={() => {
                setPicture(null);
                setPreview(null);
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold text-accent hover:bg-surface"
            >
              Remove
            </button>
          ) : null}
        </div>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          aria-label="Choose a picture"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so choosing the same file again still fires
            if (!file) return;
            if (file.size > MAX_FILE) return setPictureError("That image is over 20 MB. Try a smaller one.");
            setPictureError(null);
            setPicture({ file });
            setPreview(URL.createObjectURL(file));
          }}
        />
        {pictureError ? (
          <p role="alert" className="text-sm text-accent">
            {pictureError}
          </p>
        ) : null}
      </fieldset>

      {announcement?.published ? (
        <button disabled={pending} name="intent" value="save" className={`self-start ${primary}`}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-3">
            <button disabled={pending} name="intent" value="publish" className={primary}>
              {pending ? "Sending…" : "Publish"}
            </button>
            <button disabled={pending} name="intent" value="save" className={quiet}>
              Save as a draft
            </button>
          </div>
          <p className="text-sm text-muted">
            It goes on your page and into your readers’ news. Your followers’ inboxes get one update from you a day, and you can publish three.
          </p>
        </div>
      )}
    </form>
  );
}

/** Asks once more before deleting. */
export function DeleteAnnouncement({ authorId, id }: { authorId: string; id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AnnouncementFormState, FormData>(removeAnnouncement, {});
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-sm font-semibold text-accent underline underline-offset-4">
        Delete this update
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormError message={state.error} />
      <input type="hidden" name="authorId" value={authorId} />
      <input type="hidden" name="id" value={id} />
      <p>Delete it for good? It’ll come off your page and out of your followers’ inboxes.</p>
      <div className="flex gap-3">
        <button disabled={pending} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-60">
          {pending ? "Deleting…" : "Delete"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 text-sm font-semibold text-muted">
          Keep it
        </button>
      </div>
    </form>
  );
}
