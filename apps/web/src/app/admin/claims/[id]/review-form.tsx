"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/app/(auth)/fields";
import { TextArea } from "@/app/studio/text-area";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { type AdminFormState, reviewClaim } from "../../actions";

type Lookalike = { id: string; name: string; works: number; is_verified: boolean };

export function ReviewForm({
  claimId,
  newName,
  lookalikes,
  managedBy,
}: {
  claimId: string;
  /** The author they've asked us to add, if they aren't on file. */
  newName: string | null;
  lookalikes: Lookalike[];
  managedBy: string | null;
}) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(reviewClaim, {});
  const [message, setMessage] = useState("");
  const [author, setAuthor] = useState("");
  // Moving a page is offered when we know, or picking a verified lookalike means, someone has it.
  const taken = Boolean(managedBy) || lookalikes.some((a) => a.id === author && a.is_verified);
  const button = "rounded-full px-5 py-3 font-semibold disabled:opacity-60";

  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="flex h-fit flex-col gap-5 rounded-2xl border border-border bg-surface p-6">
      <h2 className="font-display text-3xl">Decide</h2>
      <FormError message={state.error} />
      <input type="hidden" name="claimId" value={claimId} />
      {newName ? (
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-2 font-semibold">Who are they?</legend>
          {[{ id: "", label: `Add ${newName} as a new author` }, ...lookalikes.map((a) => ({ id: a.id, label: `${a.name} (${a.works} on file${a.is_verified ? ", verified" : ""})` }))].map(
            (o) => (
              <label key={o.id} className="flex items-center gap-2">
                <input type="radio" name="author" value={o.id} checked={author === o.id} onChange={() => setAuthor(o.id)} />
                {o.label}
              </label>
            ),
          )}
        </fieldset>
      ) : null}
      {taken ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="transfer" className="mt-0.5" />
          <span>
            Take this page from {managedBy ? `@${managedBy}` : "whoever manages it"}, clear what they added, and give it to this claimant
          </span>
        </label>
      ) : null}
      <TextArea
        label="Message to them"
        name="message"
        rows={4}
        maxLength={2000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        hint="Goes in the email. Needed unless you’re approving."
      />
      <button name="decision" value="approve" disabled={pending} className={`${button} bg-primary text-primary-text`}>
        Approve
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button name="decision" value="ask" disabled={pending} className={`${button} border border-border`}>
          Ask for more
        </button>
        <button name="decision" value="reject" disabled={pending} className={`${button} border border-border text-accent`}>
          Turn down
        </button>
      </div>
    </form>
  );
}
