"use client";

import { authErrorMessage } from "@booksyde/shared";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/*
 * "Continue with Apple" and "Continue with Google" for the sign-up and sign-in pages.
 * One tap instead of an emailed code, and both work inside Facebook's and Instagram's
 * in-app browsers. Each stays hidden until it's set up in Supabase (Auth > Providers) and
 * switched on in Vercel: NEXT_PUBLIC_APPLE_SIGN_IN=on, NEXT_PUBLIC_GOOGLE_SIGN_IN=on.
 * The provider sends the reader back through /auth/callback?flow=oauth, which signs them in.
 */
export const appleSignInEnabled = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "on";
export const googleSignInEnabled = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on";

type Provider = "apple" | "google";

export function SocialButtons({ next }: { next: string }) {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!appleSignInEnabled && !googleSignInEnabled) return null;

  async function continueWith(provider: Provider) {
    setPending(provider);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?flow=oauth&provider=${provider}&next=${encodeURIComponent(next)}`,
      },
    });
    // On success the browser is already on its way to Apple or Google.
    if (error) {
      setError(authErrorMessage(error));
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {appleSignInEnabled ? (
        <button
          type="button"
          onClick={() => continueWith("apple")}
          disabled={pending !== null}
          className="flex w-full items-center justify-center gap-2.5 rounded-full bg-black py-3.5 font-semibold text-white transition hover:opacity-85 disabled:opacity-60 dark:bg-white dark:text-black"
        >
          <svg aria-hidden viewBox="0 0 17 20" className="-mt-0.5 h-5 w-auto" fill="currentColor">
            <path d="M14.2 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.7 4.8 2 5.8 1.1 7.4c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3 0 0-2.8-1.1-2.9-4.4ZM11.6 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3-1.5Z" />
          </svg>
          {pending === "apple" ? "Opening Apple…" : "Continue with Apple"}
        </button>
      ) : null}
      {googleSignInEnabled ? (
        <button
          type="button"
          onClick={() => continueWith("google")}
          disabled={pending !== null}
          // Google's own button colours, light and dark.
          className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-white py-3.5 font-semibold text-[#1F1F1F] transition hover:bg-[#F8F8F8] disabled:opacity-60 dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1E1F20]"
        >
          <svg aria-hidden viewBox="0 0 48 48" className="h-[18px] w-[18px]">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          {pending === "google" ? "Opening Google…" : "Continue with Google"}
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-muted">
        <span className="h-px flex-1 bg-border" />
        or use your email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
