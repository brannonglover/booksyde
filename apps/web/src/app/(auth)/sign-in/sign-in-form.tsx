"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { type AuthFormState, sendEmailCode, signIn } from "../actions";
import { AgreeToTerms } from "../agree-to-terms";
import { SocialButtons } from "../social-buttons";
import { EmailCodeStep } from "../email-code";
import { Field, FormError, PasswordField, SubmitButton } from "../fields";

export function SignInForm() {
  const next = useSearchParams().get("next") ?? "/";
  // Bumped by "use a different email", which starts the form afresh.
  const [attempt, setAttempt] = useState(0);
  return <SignInSteps key={attempt} next={next} onStartOver={() => setAttempt((n) => n + 1)} />;
}

function SignInSteps({ next, onStartOver }: { next: string; onStartOver: () => void }) {
  const linkFailed = useSearchParams().get("error") === "link";
  const [state, action] = useActionState<AuthFormState, FormData>(signIn, {});
  const [codeState, sendCode, sendingCode] = useActionState<AuthFormState, FormData>(sendEmailCode, {});

  if (codeState.sentTo) {
    return (
      <EmailCodeStep
        flow="signin"
        next={next}
        sent={codeState}
        resend={sendCode}
        resending={sendingCode}
        onStartOver={onStartOver}
      />
    );
  }

  const errors = { ...codeState.fieldErrors, ...state.fieldErrors };
  const email = state.values?.email ?? codeState.values?.email;
  return (
    <div className="flex flex-col gap-5">
      <AgreeToTerms doing="continuing" />
      <SocialButtons next={next} />
      <form action={action} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="flow" value="signin" />
        <input type="hidden" name="next" value={next} />
        <FormError
          message={
            state.error ??
            codeState.error ??
            (linkFailed ? "That link didn’t work or has expired. Try again?" : undefined)
          }
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={email}
          error={errors.email}
          key={`email-${email ?? ""}`}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          error={state.fieldErrors?.password}
          aside={
            <Link href="/forgot-password" className="text-sm font-semibold text-accent hover:underline">
              Forgot it?
            </Link>
          }
        />
        <SubmitButton pendingLabel="Opening the doors…">Sign in</SubmitButton>

        <div className="flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-muted">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <button
          type="submit"
          formAction={sendCode}
          disabled={sendingCode}
          className="w-full rounded-full border border-border bg-surface py-3.5 font-semibold transition hover:border-text/40 disabled:opacity-60"
        >
          {sendingCode ? "Sending…" : "✉️  Email me a code instead"}
        </button>
      </form>
    </div>
  );
}
