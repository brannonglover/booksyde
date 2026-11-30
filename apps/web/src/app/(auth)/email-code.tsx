"use client";

import { useActionState } from "react";
import { type AuthFormState, verifyEmailCode } from "./actions";
import { Field, FormError, SubmitButton } from "./fields";

/*
 * Step two of signing up or signing in by email: type the code we just sent.
 * The sign-up and sign-in forms show this once sendEmailCode has emailed one.
 */

const linkButton = "font-semibold text-accent underline underline-offset-4 hover:opacity-80 disabled:opacity-60";

export function EmailCodeStep({
  flow,
  next,
  sent,
  resend,
  resending,
  onStartOver,
}: {
  flow: "signup" | "signin";
  next: string;
  /** What sendEmailCode returned: the address, and what the reader typed (sent back with the code). */
  sent: AuthFormState;
  /** sendEmailCode again, for "send a new code". */
  resend: (form: FormData) => void;
  resending: boolean;
  onStartOver: () => void;
}) {
  const [state, verify] = useActionState<AuthFormState, FormData>(verifyEmailCode, {});
  const email = sent.sentTo ?? "";
  const displayName = sent.values?.displayName ?? "";
  const hidden = (
    <>
      <input type="hidden" name="flow" value={flow} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="displayName" value={displayName} />
    </>
  );
  const address = <span className="font-semibold text-text">{email}</span>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-3">
        <p className="text-5xl" aria-hidden>
          ✉️
        </p>
        <h2 className="font-display text-4xl">Check your email</h2>
        <p className="text-lg text-muted">
          {flow === "signin" ? (
            <>If there&rsquo;s an account for {address}, we&rsquo;ve sent it a code.</>
          ) : (
            <>We sent a code to {address}.</>
          )}{" "}
          Type it below to {flow === "signup" ? "finish joining" : "sign in"}.
        </p>
      </div>

      <form action={verify} className="flex flex-col gap-4" noValidate>
        {hidden}
        <FormError message={state.error ?? sent.error} />
        <Field
          label="Code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={10}
          placeholder="123456"
          autoFocus
          error={state.fieldErrors?.code}
          className="font-mono text-2xl tracking-[0.4em]"
        />
        <SubmitButton pendingLabel="Checking…">{flow === "signup" ? "Start my shelf" : "Sign in"}</SubmitButton>
      </form>

      <form action={resend} className="text-sm text-muted">
        {hidden}
        Can&rsquo;t find it? Check your spam folder,{" "}
        <button type="submit" disabled={resending} className={linkButton}>
          {resending ? "sending…" : "send a new code"}
        </button>
        , or{" "}
        <button type="button" onClick={onStartOver} className={linkButton}>
          use a different email
        </button>
        . The button in the email works too.
      </form>
    </div>
  );
}
