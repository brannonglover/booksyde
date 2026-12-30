import { freeUsernameFor } from "@booksyde/shared";
import { after, type NextRequest, NextResponse } from "next/server";
import { AnalyticsEvent } from "@/lib/analytics";
import { captureServerEvent } from "@/lib/analytics-server";
import { FLASH_COOKIE, type FlashKind } from "@/lib/flash";
import { sendMetaSignUp } from "@/lib/meta-server";
import { creditAuthor } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";
import { welcomeQuietly } from "@/lib/welcome";

/**
 * Where email links land (sign-in links, confirmations, password resets).
 * Supabase sends back a one-time `code`; we swap it for a session cookie
 * and continue to `next`.
 *
 * Sign-up confirmations carry `flow=signup` so we can say "Email confirmed"
 * with a toast (see components/flash-toast.tsx) on the page they land on.
 * Sign in with Apple or Google comes back with `flow=oauth` (and `provider`): new
 * or returning, we only know from when the account was made.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const isSignup = searchParams.get("flow") === "signup";
  const isOAuth = searchParams.get("flow") === "oauth";
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  // Supabase reports an expired or reused link with ?error=… instead of a code.
  if (code && !searchParams.has("error")) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Password-reset links land here too; those aren't counted as sign-ins.
      const isNewOAuth = isOAuth && !!data.user && Date.now() - new Date(data.user.created_at).getTime() < 10 * 60_000;
      // A member who reused the sign-up form gets a flow=signup link too; only a fresh account is a sign-up.
      const isNewSignup = isSignup && !!data.user && Date.now() - new Date(data.user.created_at).getTime() < 60 * 60_000;
      if (isNewOAuth && data.user) await nameFromProvider(supabase, data.user);
      if ((isNewSignup || isNewOAuth) && data.user) {
        const userId = data.user.id;
        after(() => welcomeQuietly(userId));
        const method = isOAuth ? (searchParams.get("provider") === "google" ? "google" : "apple") : "email_confirmation";
        await sendMetaSignUp({ userId, email: data.user.email, method });
        await creditAuthor(supabase, userId);
      }
      // Password-reset links land here too; those aren't counted as sign-ins.
      if (data.user && next !== "/update-password") {
        captureServerEvent(
          data.user.id,
          isNewSignup || isNewOAuth ? AnalyticsEvent.SignedUp : AnalyticsEvent.SignedIn,
          { method: isOAuth ? (searchParams.get("provider") === "google" ? "google" : "apple") : isSignup ? "email_confirmation" : "email_link" },
          { email: data.user.email },
        );
      }
      const response = NextResponse.redirect(new URL(next, origin));
      const firstName = (user: User | null) =>
        String(user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
      if (isSignup) flash(response, "confirmed", firstName(data.user));
      if (isNewOAuth) flash(response, "welcome", firstName(data.user));
      return response;
    }
    // Supabase only hands out a sign-up code once the email is verified, so if the swap fails here
    // (usually: link opened in a different browser than the one they signed up in), they're still
    // confirmed; they just need to sign in.
    if (isSignup) {
      const response = NextResponse.redirect(
        new URL(next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`, origin),
      );
      flash(response, "confirmed-sign-in");
      return response;
    }
  }
  return NextResponse.redirect(new URL("/sign-in?error=link", origin));
}

/**
 * A new Apple or Google account arrives with only a full name (Apple: only the first time), so the
 * signup trigger made a "reader_…" profile; give it the reader's name and a username from it.
 */
async function nameFromProvider(supabase: Awaited<ReturnType<typeof createClient>>, user: User) {
  const name = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim().slice(0, 60);
  if (!name) return;
  try {
    const { data: profile } = await supabase.from("profiles").select("username, display_name").eq("id", user.id).maybeSingle();
    if (!profile) return;
    const username = profile.username.startsWith("reader_") ? await freeUsernameFor(supabase, name) : undefined;
    await supabase
      .from("profiles")
      .update({ display_name: profile.display_name || name, ...(username ? { username } : {}) })
      .eq("id", user.id);
  } catch (e) {
    // The account works either way; they can name themselves in settings.
    console.error("[auth] naming a new Apple or Google account failed:", e);
  }
}

type User = { id: string; user_metadata?: Record<string, unknown> };

function flash(response: NextResponse, kind: FlashKind, detail = "") {
  const value = detail ? `${kind}:${detail}` : kind;
  // Readable by the toast (not httpOnly) and gone within a minute even if never shown.
  // (Next URL-encodes the value; the toast decodes it.)
  response.cookies.set(FLASH_COOKIE, value, { path: "/", maxAge: 60, sameSite: "lax" });
}
