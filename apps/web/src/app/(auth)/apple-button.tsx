"use client";

import { authErrorMessage } from "@booksyde/shared";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/*
 * "Continue with Apple" for the sign-up and sign-in pages. It's one tap on an iPhone and
 * works inside Facebook's and Instagram's in-app browsers. Hidden until Apple is set up in
 * Supabase (Auth > Providers > Apple) and NEXT_PUBLIC_APPLE_SIGN_IN=on is set in Vercel.
 * Apple sends the reader back through /auth/callback?flow=oauth, which signs them in.
 */
export const appleSignInEnabled = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "on";

export function AppleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!appleSignInEnabled) return null;

  async function continueWithApple() {
    setPending(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "apple",
      options: { redirectTo: `${window.location.origin}/auth/callback?flow=oauth&next=${encodeURIComponent(next)}` },
    });
    // On success the browser is already on its way to Apple.
    if (error) {
      setError(authErrorMessage(error));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={continueWithApple}
        disabled={pending}
        className="flex w-full items-center justify-center gap-2.5 rounded-full bg-black py-3.5 font-semibold text-white transition hover:opacity-85 disabled:opacity-60 dark:bg-white dark:text-black"
      >
        <svg aria-hidden viewBox="0 0 17 20" className="-mt-0.5 h-5 w-auto" fill="currentColor">
          <path d="M14.2 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.7 4.8 2 5.8 1.1 7.4c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3 0 0-2.8-1.1-2.9-4.4ZM11.6 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3-1.5Z" />
        </svg>
        {pending ? "Opening Apple…" : "Continue with Apple"}
      </button>
      {error ? (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-muted">
        <span className="h-px flex-1 bg-border" />
        or use your email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
