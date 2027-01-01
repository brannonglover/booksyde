"use client";

import { type AuthorPicture, setAuthorPicture } from "@booksyde/shared";
import { useRef, useState } from "react";
import { shrinkPicture } from "@/lib/shrink-picture";
import { createClient } from "@/lib/supabase/client";
import { authorPictureChanged } from "../../actions";

const MAX_FILE = 20 * 1024 * 1024;
/** Longest side each is shrunk to: twice what it's shown at. */
const LONGEST: Record<AuthorPicture, number> = { photo: 800, banner: 2200 };

export function PictureField({
  authorId,
  which,
  src,
  onChange,
}: {
  authorId: string;
  which: AuthorPicture;
  src: string | null;
  onChange: (url: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noun = which === "photo" ? "photo" : "banner";

  async function save(file: File | null) {
    setBusy(true);
    setError(null);
    try {
      let picture: Blob | null = null;
      if (file) {
        picture = await shrinkPicture(file, LONGEST[which]).catch(() => null);
        if (!picture) return setError("We couldn’t open that image. Try a JPEG or PNG.");
      }
      onChange(await setAuthorPicture(createClient(), authorId, which, picture));
      await authorPictureChanged(authorId);
    } catch (e) {
      console.error(`[author studio] saving the ${noun} failed`, e);
      setError(`We couldn’t save your ${noun}. Please try again.`);
    } finally {
      setBusy(false);
    }
  }

  const button = "rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-text/40 hover:bg-surface disabled:opacity-60";
  return (
    <fieldset id={which} className="flex min-w-0 scroll-mt-6 flex-col gap-3">
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted">Your {noun}</legend>
      <div
        className={`grid place-items-center overflow-hidden border border-border bg-surface text-sm text-muted ${
          which === "photo" ? "size-40 rounded-full" : "h-40 w-full rounded-2xl"
        }`}
      >
        {src ? (
          // Plain <img>: already small, from our own storage.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Your ${noun}`} className={`size-full object-cover ${which === "photo" ? "object-top" : ""}`} />
        ) : (
          <span aria-hidden>No {noun} yet</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Saving…" : src ? `Change ${noun}` : `Upload a ${noun}`}
        </button>
        {src ? (
          <button type="button" className={`${button} text-accent`} disabled={busy} onClick={() => save(null)}>
            Remove
          </button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`Choose a ${noun}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so choosing the same file again still fires
          if (!file) return;
          if (file.size > MAX_FILE) return setError("That image is over 20 MB. Try a smaller one.");
          void save(file);
        }}
      />
      {error ? (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      ) : which === "banner" ? (
        <p className="text-sm text-muted">Wide pictures work best; about four times as wide as tall.</p>
      ) : null}
    </fieldset>
  );
}
