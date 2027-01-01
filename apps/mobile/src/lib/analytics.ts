import { AnalyticsEvent, type AnalyticsEventName } from '@booksyde/shared';
import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/**
 * Product analytics (PostHog), the app's half of what apps/web/src/lib/analytics.ts
 * does for the website: the same project, the same event names (from
 * @booksyde/shared), and the same Supabase user id, so a reader who uses both is
 * one person in PostHog. Every event carries `platform: "ios"` (or "android").
 *
 * Off unless EXPO_PUBLIC_POSTHOG_KEY is set, and even then only in release builds
 * on a phone: `expo start`, dev builds and the web build send nothing. Set the
 * key only in the EAS "production" environment (`npx eas-cli env:create`).
 */
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

export const posthog: PostHog | null =
  KEY && !__DEV__ && Platform.OS !== 'web'
    ? new PostHog(KEY, {
        host: HOST,
        // Application Installed / Opened / Backgrounded: installs are the number an App Store ad moves.
        captureAppLifecycleEvents: true,
        // Like the website: only readers who sign in become PostHog persons.
        personProfiles: 'identified_only',
        // Recordings of screens and taps, to see where readers get stuck. Keep the privacy policy
        // (apps/web/src/app/privacy/page.tsx) true to what's captured here.
        enableSessionReplay: true,
        sessionReplayConfig: {
          maskAllTextInputs: true, // hides all text, not only input fields
          maskAllImages: false, // lets book covers show; wrap anything personal in PostHogMaskView
          // Both are on by default. Request addresses can hold what a reader searched for.
          captureNetworkTelemetry: false,
          captureLog: false,
        },
      })
    : null;

posthog?.register({ platform: Platform.OS, app: 'mobile' });

export { AnalyticsEvent };

/** Records an event (no-op when analytics is off). */
export function capture(event: AnalyticsEventName, properties: Record<string, string | number | boolean | null | string[]> = {}) {
  posthog?.capture(event, properties);
}

/** Records a screen view, by route (e.g. "/book/[id]") so every book counts as one screen. */
export function captureScreen(route: string, path: string) {
  posthog?.screen(route, { path });
}

/**
 * Records a sign-in, or a sign-up for an account made just now (the same rule as the
 * website's verifyEmailCode). Identifies the reader first, so the event, and the
 * browsing before it, land on their profile.
 *
 * With Apple or Google either form can make an account, so `isNew` comes from the
 * caller (social-sign-in.tsx) instead of from which form they used.
 */
export function captureAuth(
  user: { id: string; email?: string; created_at: string },
  flow: 'signup' | 'signin',
  extra: { heard_about?: string; method?: 'email_code' | 'apple' | 'google'; isNew?: boolean } = {},
) {
  if (!posthog) return;
  const isNew = extra.isNew ?? (flow === 'signup' && Date.now() - new Date(user.created_at).getTime() < 60 * 60_000);
  posthog.identify(user.id, {
    $set: user.email ? { email: user.email } : {},
    // The first answer sticks: a reader who reinstalls and answers again keeps their original one.
    $set_once: isNew && extra.heard_about ? { heard_about: extra.heard_about, signed_up_on: Platform.OS } : {},
  });
  capture(isNew ? AnalyticsEvent.SignedUp : AnalyticsEvent.SignedIn, {
    method: extra.method ?? 'email_code',
    form: flow === 'signup' ? 'sign_up' : 'sign_in',
    ...(isNew && extra.heard_about ? { heard_about: extra.heard_about } : {}),
  });
}

/** Records a book put on, moved between, or taken off the shelves. */
export function captureShelving(workId: string, next: string | null, previous: string | null | undefined, extra: { guest?: boolean } = {}) {
  if (next) capture(AnalyticsEvent.BookShelved, { status: next, previous_status: previous ?? null, work_id: workId, ...extra });
  else capture(AnalyticsEvent.BookUnshelved, { previous_status: previous ?? null, work_id: workId, ...extra });
}

/**
 * Call once at launch: ties PostHog to whoever is signed in (also when the app opens
 * already signed in) and forgets them on sign-out, as IdentifyReader does on the website.
 */
export function startAnalyticsIdentity() {
  if (!posthog || !supabase) return;
  const client = posthog;
  supabase.auth.getSession().then(({ data }) => {
    const user = data.session?.user;
    if (user) client.identify(user.id, user.email ? { $set: { email: user.email } } : undefined);
  });
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') client.reset();
  });
}
