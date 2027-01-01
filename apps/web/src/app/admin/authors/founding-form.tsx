"use client";

import { useActionState } from "react";
import { type AdminFormState, setFounding } from "../actions";

export function FoundingForm({ authorId, founding }: { authorId: string; founding: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(setFounding, {});
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="authorId" value={authorId} />
      <input type="hidden" name="founding" value={String(!founding)} />
      <button disabled={pending} className="text-sm font-semibold text-accent underline underline-offset-4 disabled:opacity-60">
        {founding ? "Remove Founding Author" : "Make a Founding Author"}
      </button>
      {state.error ? (
        <p role="alert" className="text-sm text-accent">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
