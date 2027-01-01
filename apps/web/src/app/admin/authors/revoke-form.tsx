"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/app/(auth)/fields";
import { TextArea } from "@/app/studio/text-area";
import { type AdminFormState, revokeAuthor } from "../actions";

/** Asks why before it does anything: the reason goes to them, and in the log. */
export function RevokeForm({ authorId }: { authorId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AdminFormState, FormData>(revokeAuthor, {});
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-accent underline underline-offset-4">
        Revoke access
      </button>
    );
  }
  return (
    <form action={action} className="flex w-full max-w-md flex-col gap-3">
      <FormError message={state.error} />
      <input type="hidden" name="authorId" value={authorId} />
      <TextArea label="Why? They’ll see this" name="reason" id={`reason-${authorId}`} rows={2} maxLength={2000} required />
      <div className="flex gap-3">
        <button disabled={pending} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-60">
          {pending ? "Revoking…" : "Revoke access"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 text-sm font-semibold text-muted">
          Keep it
        </button>
      </div>
    </form>
  );
}
