"use server";

import {
  authErrorMessage,
  emailCodeSchema,
  emailSchema,
  emailSignUpSchema,
  fieldErrors,
  freeUsernameFor,
  passwordSchema,
  signInSchema,
} from "@booksyde/shared";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { FLASH_COOKIE } from "@/lib/flash";
import { sendMetaSignUp } from "@/lib/meta-server";
import { creditAuthor } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";
import { welcomeQuietly } from "@/lib/welcome";

export type AuthFormState = {
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
  /** Echoed back so the form keeps what the reader typed (never the password). */
  values?: Record<string, string>;
  /** Set when we emailed the reader instead of signing them in. */
  sentTo?: string;
};

/** Only follow same-site paths like "/books/123", never "//evil.com". */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

async function siteOrigin() {
  const h = await headers();
  return h.get("origin") ?? `http://${h.get("host") ?? "localhost:3000"}`;
}

/**
 * The reader sees a friendly message; the server log keeps what Supabase actually said
 * (one string, so the dev log file doesn't flatten it). In development the form shows it too.
 */
function reportAuthError(action: string, error: { status?: number; code?: string; message: string }) {
  const detail = `${error.status ?? "?"} ${error.code ?? "no_code"}: ${error.message}`;
  console.error(`[auth] ${action} failed: ${detail}`);
  const friendly = authErrorMessage(error);
  return process.env.NODE_ENV === "development" ? `${friendly} (Supabase: ${detail})` : friendly;
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function signIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { email: text(form, "email") };
  const parsed = signInSchema.safeParse({ email: values.email, password: text(form, "password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: reportAuthError("signIn", error), values };
  captureServerEvent(data.user.id, AnalyticsEvent.SignedIn, { method: "password" }, { email: data.user.email });
  redirect(safeNext(form.get("next")));
}

/**
 * Step one of signing up or signing in by email: we email a 6-digit code (plus a link, for
 * the app and anyone who prefers it). Typing the code back in keeps the reader in the same
 * browser, which matters inside Facebook's and Instagram's in-app browsers, where an
 * emailed link opens somewhere else and lands them signed out.
 *
 * flow=signup creates the account (name → username picked for them); flow=signin only
 * emails existing members, and replies the same way either way so emails can't be probed.
 */
export async function sendEmailCode(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const signup = form.get("flow") === "signup";
  const values = { email: text(form, "email"), displayName: text(form, "displayName") };
  const next = safeNext(form.get("next"));
  const supabase = await createClient();

  let email: string;
  let data: Record<string, string> | undefined;
  if (signup) {
    const parsed = emailSignUpSchema.safeParse(values);
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
    email = parsed.data.email;
    const username = await freeUsernameFor(supabase, parsed.data.displayName);
    // Read by the handle_new_user trigger to create the profile.
    data = { display_name: parsed.data.displayName, ...(username ? { username } : {}) };
  } else {
    const parsed = emailSchema.safeParse(values.email);
    if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0]?.message }, values };
    email = parsed.data;
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: signup,
      data,
      // The link in the email still works; flow=signup there shows the "Email confirmed" toast.
      emailRedirectTo: `${await siteOrigin()}/auth/callback?${signup ? "flow=signup&" : ""}next=${encodeURIComponent(next)}`,
    },
  });
  // Signing in, only rate limits are worth saying (anything else would hint whether the account exists).
  if (error && (signup || /rate limit/i.test(error.message))) {
    return { error: reportAuthError("sendEmailCode", error), values };
  }
  return { sentTo: email, values: { ...values, email } };
}

/** Step two: the code from the email signs the reader in here (and confirms a new account). */
export async function verifyEmailCode(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const signup = form.get("flow") === "signup";
  const values = { email: text(form, "email"), displayName: text(form, "displayName") };
  const email = emailSchema.safeParse(values.email);
  if (!email.success) return { error: "Start again with your email address.", values };
  const code = emailCodeSchema.safeParse(text(form, "code"));
  if (!code.success) return { sentTo: email.data, fieldErrors: { code: code.error.issues[0]?.message }, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error || !data.user) {
    const message = error ? reportAuthError("verifyEmailCode", error) : "That code didn’t work. Try again?";
    return { sentTo: email.data, fieldErrors: { code: message }, values };
  }

  // New means the sign-up form made this account just now. The sign-in form can't create
  // accounts (shouldCreateUser: false), so a sign-in soon after joining, say in another
  // browser, is still a sign-in. A member who reuses the sign-up form has an old account.
  const isNew = signup && Date.now() - new Date(data.user.created_at).getTime() < 60 * 60_000;
  captureServerEvent(
    data.user.id,
    isNew ? AnalyticsEvent.SignedUp : AnalyticsEvent.SignedIn,
    { method: "email_code", form: signup ? "sign_up" : "sign_in" },
    { email: data.user.email },
  );
  if (isNew) {
    const userId = data.user.id;
    await sendMetaSignUp({ userId, email: data.user.email, method: "email_code" });
    await creditAuthor(supabase, userId);
    after(() => welcomeQuietly(userId));
    const name = String(data.user.user_metadata?.display_name ?? "").trim().split(/\s+/)[0] ?? "";
    (await cookies()).set(FLASH_COOKIE, `confirmed${name ? `:${name}` : ""}`, { path: "/", maxAge: 60, sameSite: "lax" });
  }
  redirect(safeNext(form.get("next")));
}

export async function requestPasswordReset(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { email: text(form, "email") };
  const email = emailSchema.safeParse(values.email);
  if (!email.success) return { fieldErrors: { email: email.error.issues[0]?.message }, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/update-password`,
  });
  if (error && /rate limit/i.test(error.message)) return { error: reportAuthError("requestPasswordReset", error), values };
  return { sentTo: email.data };
}

export async function updatePassword(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const password = passwordSchema.safeParse(text(form, "password"));
  if (!password.success) return { fieldErrors: { password: password.error.issues[0]?.message } };
  if (text(form, "confirm") !== password.data) return { fieldErrors: { confirm: "Those passwords don’t match" } };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "That reset link has expired. Ask for a new one." };
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: reportAuthError("updatePassword", error) };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
