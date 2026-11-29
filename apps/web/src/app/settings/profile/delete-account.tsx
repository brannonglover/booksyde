"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { FormError } from "@/app/(auth)/fields";
import { type DeleteAccountState, deleteMyAccount } from "./actions";

/** "Delete my account", behind a second step that spells out it can't be undone. */
export function DeleteAccount() {
  const [state, action] = useActionState<DeleteAccountState, FormData>(deleteMyAccount, {});
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);

  return (
    <section aria-labelledby="delete-account" className="mt-16 border-t border-border pt-10">
      <h2 id="delete-account" className="font-display text-3xl leading-none">
        Delete your account
      </h2>
      <p className="mt-3 max-w-2xl text-muted">
        This permanently deletes your Booksyde account: your bookplate and photo, shelves, ratings, reviews, notes, reading history,
        club posts and follows. Clubs you run pass to another member.
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-6 rounded-full border border-accent/60 px-5 py-3 font-semibold text-accent transition hover:bg-accent/10"
        >
          Delete my account…
        </button>
      ) : (
        <form action={action} className="mt-6 flex max-w-2xl flex-col gap-5 rounded-2xl border border-accent/40 bg-accent/5 p-5">
          <FormError message={state.error} />
          <label className="flex cursor-pointer items-start gap-4">
            <input
              type="checkbox"
              name="confirm"
              value="yes"
              checked={sure}
              onChange={(e) => setSure(e.target.checked)}
              className="mt-1 size-5 accent-[var(--bk-accent)]"
            />
            <span>
              <span className="block font-semibold">I understand this can’t be undone</span>
              <span className="text-sm text-muted">Everything goes straight away, and we can’t bring it back.</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <ConfirmButton disabled={!sure} />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setSure(false);
              }}
              className="rounded-full px-5 py-3 font-semibold text-muted hover:text-text"
            >
              Keep my account
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function ConfirmButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="rounded-full bg-accent px-5 py-3 font-semibold text-paper transition hover:opacity-90 disabled:opacity-50"
    >
      {pending ? "Deleting…" : "Permanently delete my account"}
    </button>
  );
}
