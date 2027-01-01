"use client";

import { suggestUsername } from "@booksyde/shared";
import { useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type AuthFormState, sendEmailCode } from "../actions";
import { AgreeToTerms } from "../agree-to-terms";
import { SocialButtons } from "../social-buttons";
import { EmailCodeStep } from "../email-code";
import { Field, FormError, SubmitButton } from "../fields";
import { AnalyticsEvent } from "@/lib/analytics";
import { readGuestShelf } from "@/lib/guest-shelf";
import { MetaEvent, trackMeta } from "@/lib/meta";
import { setDraft } from "./draft-profile";

/*
 * Joining takes a name and an email: we email a code, they type it back, and they're in.
 * No password, and no username to invent (we pick one from their name; it's changeable in
 * settings). Ad visitors were leaving the old four-field form within seconds.
 */
export function SignUpForm() {
  const next = useSearchParams().get("next") ?? "/";
  // Bumped by "use a different email", which starts the form afresh.
  const [attempt, setAttempt] = useState(0);
  return <SignUpSteps key={attempt} next={next} onStartOver={() => setAttempt((n) => n + 1)} />;
}

function SignUpSteps({ next, onStartOver }: { next: string; onStartOver: () => void }) {
  const [sent, send, sending] = useActionState<AuthFormState, FormData>(sendEmailCode, {});
  const [displayName, setDisplayName] = useState(sent.values?.displayName ?? "");
  // Books they shelved before joining (lib/guest-shelf.ts), which come with them.
  const savedBooks = useSyncExternalStore(
    () => () => {},
    () => readGuestShelf().length,
    () => 0,
  );

  // The first tap into a field: tells "opened the page and left" from "started, then gave up".
  const started = useRef(false);
  function onFieldFocus(e: React.FocusEvent<HTMLFormElement>) {
    if (started.current || !(e.target instanceof HTMLInputElement) || e.target.type === "hidden") return;
    started.current = true;
    if (posthog.__loaded) posthog.capture(AnalyticsEvent.SignUpStarted, { field: e.target.name });
    trackMeta(MetaEvent.Lead);
  }

  // Keep the profile preview in step with the form.
  useEffect(() => setDraft({ displayName, username: suggestUsername(displayName) }), [displayName]);

  if (sent.sentTo) {
    return (
      <EmailCodeStep
        flow="signup"
        next={next}
        sent={sent}
        resend={send}
        resending={sending}
        onStartOver={onStartOver}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {savedBooks ? (
        <p className="rounded-xl bg-surface px-4 py-3 text-sm ring-1 ring-border">
          📚 The {savedBooks === 1 ? "book" : `${savedBooks} books`} you saved will be on your shelf when you join.
        </p>
      ) : null}
      {/* Above every way to join, so it covers them all. */}
      <AgreeToTerms doing="joining" />
      <SocialButtons next={next} />
      <form action={send} onFocus={onFieldFocus} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="flow" value="signup" />
        <input type="hidden" name="next" value={next} />
        <FormError message={sent.error} />
        <Field
          label="Your name"
          name="displayName"
          autoComplete="name"
          placeholder="Margot Okafor"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={sent.fieldErrors?.displayName}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={sent.values?.email}
          error={sent.fieldErrors?.email}
          hint="We’ll email you a code to type in. No password needed."
          key={`email-${sent.values?.email ?? ""}`}
        />
        <SubmitButton pendingLabel="Sending your code…">Email me a code</SubmitButton>
        <p className="text-center text-xs text-muted">Free forever. No ads, no selling your reading history.</p>
      </form>
    </div>
  );
}
