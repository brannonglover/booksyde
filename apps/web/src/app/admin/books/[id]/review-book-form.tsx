"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError } from "@/app/(auth)/fields";
import { TextArea } from "@/app/studio/text-area";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import type { AdminFormState } from "../../actions";
import { reviewBookRequest } from "../actions";

type Lookalike = { id: string; title: string; by: string; why: string };

export function ReviewBookForm({ requestId, adding, lookalikes }: { requestId: string; adding: boolean; lookalikes: Lookalike[] }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(reviewBookRequest, {});
  const [message, setMessage] = useState("");
  // A likely match starts out chosen: adding a second copy should be the deliberate choice.
  const [work, setWork] = useState(lookalikes.find((b) => b.why)?.id ?? "");
  const button = "rounded-full px-5 py-3 font-semibold disabled:opacity-60";
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="flex h-fit flex-col gap-5 rounded-2xl border border-border bg-surface p-6">
      <h2 className="font-display text-3xl">Decide</h2>
      <FormError message={state.error} />
      <input type="hidden" name="requestId" value={requestId} />
      {adding && lookalikes.length ? (
        <fieldset className="flex flex-col gap-3 text-sm">
          <legend className="mb-2 font-semibold">Do we have it already?</legend>
          <label className="flex items-start gap-2">
            <input type="radio" name="work" value="" checked={work === ""} onChange={() => setWork("")} className="mt-0.5" />
            No, add it as a new book
          </label>
          {lookalikes.map((b) => (
            <div key={b.id} className="flex items-start justify-between gap-2">
              <label className="flex min-w-0 items-start gap-2">
                <input type="radio" name="work" value={b.id} checked={work === b.id} onChange={() => setWork(b.id)} className="mt-0.5" />
                <span className="min-w-0">
                  {b.title}
                  {b.by ? <span className="text-muted"> by {b.by}</span> : null}
                  {b.why ? <strong className="block text-accent">{b.why}</strong> : null}
                </span>
              </label>
              <Link href={`/books/${b.id}`} target="_blank" className="shrink-0 text-accent underline underline-offset-4">
                See<span className="sr-only"> {b.title} in a new tab</span>
              </Link>
            </div>
          ))}
          {work ? <p className="text-muted">It’ll be credited to them and given any details it lacks. What’s there stays.</p> : null}
        </fieldset>
      ) : null}
      <TextArea
        label="Message to them"
        name="message"
        rows={4}
        maxLength={2000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        hint="Goes in the email. Needed to turn it down."
      />
      <button name="decision" value="approve" disabled={pending} className={`${button} bg-primary text-primary-text`}>
        {adding ? (work ? "Approve for this book" : "Add the book") : "Make the changes"}
      </button>
      <button name="decision" value="reject" disabled={pending} className={`${button} border border-border text-accent`}>
        Turn down
      </button>
    </form>
  );
}
