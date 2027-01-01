"use client";

import { type EmailSettings, NOTICE_SETTINGS } from "@booksyde/shared";
import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/app/(auth)/fields";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { type EmailSettingsState, saveEmailSettings } from "./actions";

export function EmailForm({ settings }: { settings: EmailSettings }) {
  const [state, action] = useActionState<EmailSettingsState, FormData>(saveEmailSettings, {});
  const [values, setValues] = useState(settings);
  const toggle = (key: keyof EmailSettings, label: string, hint: string) => (
    <label key={key} className="flex cursor-pointer items-start gap-4 rounded-2xl border border-border bg-surface p-5">
      <input
        type="checkbox"
        name={key}
        checked={values[key]}
        onChange={(e) => {
          const { checked } = e.target;
          setValues((v) => ({ ...v, [key]: checked }));
        }}
        className="mt-1 size-5 shrink-0 accent-[var(--bk-primary)]"
      />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="text-sm text-muted">{hint}</span>
      </span>
    </label>
  );
  const group = (where: "inbox" | "email") => NOTICE_SETTINGS.filter((s) => s.where === where).map((s) => toggle(s.key, s.label, s.hint));
  const legend = "mb-4 font-display text-3xl";
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="flex max-w-xl flex-col gap-10">
      <FormError message={state.error} />
      <fieldset className="flex flex-col gap-3">
        <legend className={legend}>In your notifications here</legend>
        {group("inbox")}
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className={legend}>By email</legend>
        {group("email")}
        {toggle(
          "monthly_picks",
          "Your next read, monthly",
          "Near the end of each month, a few ideas for your next book: the next in a series you’re reading, new books by authors you follow, what’s waiting on your Want to Read shelf, and picks close to the books you love. Also a note, now and then, when a book you searched for and we didn’t have arrives.",
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-48">
          <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
        </div>
        {state.saved ? (
          <p role="status" className="mt-2 text-sm text-success">
            ✓ Saved
          </p>
        ) : null}
      </div>
    </form>
  );
}
