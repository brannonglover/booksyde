"use client";

import { useActionState } from "react";
import { FormError } from "@/app/(auth)/fields";
import { TextArea } from "@/app/studio/text-area";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import type { AdminFormState } from "../actions";
import { moderateUpdate } from "./actions";

export function ModerateForm({ id, hidden }: { id: string; hidden: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(moderateUpdate, {});
  const quiet = "rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:border-text/40 hover:bg-surface disabled:opacity-60";
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="flex max-w-xl flex-col gap-3">
      <FormError message={state.error} />
      <input type="hidden" name="id" value={id} />
      {hidden ? (
        <button disabled={pending} name="decision" value="restore" className={`self-start ${quiet}`}>
          Put it back
        </button>
      ) : (
        <>
          <TextArea label="If you take it down, why? They’ll see this" name="reason" id={`reason-${id}`} rows={2} maxLength={2000} />
          <div className="flex flex-wrap gap-3">
            <button disabled={pending} name="decision" value="hide" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-60">
              Take it down
            </button>
            <button disabled={pending} name="decision" value="dismiss" className={quiet}>
              Leave it up
            </button>
          </div>
        </>
      )}
    </form>
  );
}
