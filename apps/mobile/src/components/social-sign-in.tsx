import { authErrorMessage, freeUsernameFor } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/text';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { captureAuth } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * "Sign in with Apple" and "Continue with Google", above the email form on sign-up
 * and sign-in. One tap instead of an emailed code, and either one makes an account
 * if there isn't one yet, so both screens show the same buttons.
 *
 * Apple: iPhone and iPad only, through Apple's own sheet. Needs the app's bundle ID
 * (com.booksyde.app) in Supabase → Auth → Providers → Apple → Client IDs.
 * Google: a Google sign-in page in a browser sheet, through Supabase. Off until
 * EXPO_PUBLIC_GOOGLE_SIGN_IN=on, because it needs Google set up in Supabase
 * (Auth → Providers → Google) and booksyde://** in Auth → URL Configuration → Redirect URLs.
 * App Review asks for Sign in with Apple wherever Google is offered, so Google
 * only shows when Apple does.
 */
const googleEnabled = process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN === 'on';

/** Where Google sends the reader back to: the browser sheet closes on this address. */
const GOOGLE_RETURN = Linking.createURL('auth/callback');

type Method = 'apple' | 'google';
type User = { id: string; email?: string; created_at: string; user_metadata?: Record<string, unknown> };

export function SocialSignIn({
  form,
  heardAbout,
  onSignedIn,
}: {
  form: 'signup' | 'signin';
  /** Signing up: how they found Booksyde, if they said (sign-up.tsx). */
  heardAbout?: string | null;
  onSignedIn: () => void;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<Method | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable, () => setAppleAvailable(false));
  }, []);

  if (!appleAvailable || !supabase) return null;
  const client = supabase;

  /** Runs one way of signing in; each resolves to the signed-in user (null if they backed out). */
  const run = async (method: Method, signIn: () => Promise<{ user: User | null; name?: string }>) => {
    setError(null);
    setBusy(method);
    try {
      const { user, name } = await signIn();
      if (!user) return;
      await finishSignIn(user, method, form, name, heardAbout ?? undefined);
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e) : 'That didn’t work. Try again?');
    } finally {
      setBusy(null);
    }
  };

  const apple = () =>
    run('apple', async () => {
      let credential: AppleAuthentication.AppleAuthenticationCredential;
      try {
        credential = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        });
      } catch (e) {
        if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return { user: null };
        throw e;
      }
      if (!credential.identityToken) throw new Error('Apple didn’t send a sign-in token. Try again?');
      const { data, error } = await client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
      if (error) throw error;
      // Apple gives the name only the first time, and never puts it in the token.
      const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
      return { user: data.user, name };
    });

  const google = () =>
    run('google', async () => {
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: GOOGLE_RETURN, skipBrowserRedirect: true },
      });
      if (error) throw error;
      const result = await WebBrowser.openAuthSessionAsync(data.url, GOOGLE_RETURN);
      if (result.type !== 'success') return { user: null };
      return { user: await sessionFromReturn(result.url) };
    });

  return (
    <View style={{ gap: spacing[3] }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={form === 'signup' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={25}
        style={[styles.button, busy && { opacity: 0.6 }]}
        onPress={busy ? () => {} : apple}
      />
      {googleEnabled ? (
        <Pressable
          onPress={google}
          disabled={!!busy}
          accessibilityRole="button"
          accessibilityLabel={form === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}
          // Google's own colours for its button, light and dark.
          style={({ pressed }) => [
            styles.button,
            styles.google,
            { backgroundColor: dark ? '#131314' : '#FFFFFF', borderColor: dark ? '#8E918F' : '#747775', opacity: busy ? 0.6 : pressed ? 0.85 : 1 },
          ]}
        >
          {busy === 'google' ? (
            <ActivityIndicator color={dark ? '#E3E3E3' : '#1F1F1F'} />
          ) : (
            <>
              <GoogleG />
              <Text style={[styles.googleLabel, { color: dark ? '#E3E3E3' : '#1F1F1F' }]}>
                {form === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}
              </Text>
            </>
          )}
        </Pressable>
      ) : null}
      {error ? (
        <View accessibilityRole="alert" style={[styles.error, { borderColor: theme.accent, backgroundColor: theme.backgroundElement }]}>
          <Text style={{ color: theme.text }}>{error}</Text>
        </View>
      ) : null}
      <View style={styles.orRow}>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
        <Text style={[styles.or, { color: theme.textSecondary }]}>OR USE YOUR EMAIL</Text>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
      </View>
    </View>
  );
}

/** Google's sign-in page returns tokens in the address (or a code, with the PKCE flow). */
async function sessionFromReturn(url: string): Promise<User | null> {
  if (!supabase) return null;
  const parsed = new URL(url);
  const params = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  parsed.searchParams.forEach((value, key) => params.set(key, value));
  const problem = params.get('error_description') ?? params.get('error');
  if (problem) throw new Error(problem);
  const code = params.get('code');
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.user;
  }
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('Google didn’t sign you in. Try again?');
  const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
  return data.user;
}

/**
 * After Apple or Google: a brand-new account gets the reader's name (the signup trigger
 * only had an email, so it made a "reader_…" profile), their "how did you find us"
 * answer, and the welcome letter. Then it's counted, as a sign-up or a sign-in.
 */
async function finishSignIn(user: User, method: Method, form: 'signup' | 'signin', appleName?: string, heardAbout?: string) {
  if (!supabase) return;
  const isNew = Date.now() - new Date(user.created_at).getTime() < 10 * 60_000;
  if (isNew) {
    const name = (appleName || String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? '')).trim().slice(0, 60);
    // Kept on the account, as the email form does, so they outlive the analytics data.
    const data = { ...(name ? { full_name: name } : {}), ...(heardAbout ? { heard_about: heardAbout } : {}) };
    if (Object.keys(data).length) await supabase.auth.updateUser({ data }).catch(() => {});
    if (name) await nameProfile(user.id, name);
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (token) fetch(`${webUrl}/api/welcome`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }
  captureAuth(user, form, { method, isNew, ...(isNew && heardAbout ? { heard_about: heardAbout } : {}) });
}

/** The website's nameFromProvider (apps/web/src/app/auth/callback/route.ts), for the app. */
async function nameProfile(userId: string, name: string) {
  if (!supabase) return;
  try {
    const { data: profile } = await supabase.from('profiles').select('username, display_name').eq('id', userId).maybeSingle();
    if (!profile) return;
    const username = profile.username.startsWith('reader_') ? await freeUsernameFor(supabase, name) : undefined;
    await supabase
      .from('profiles')
      .update({ display_name: profile.display_name || name, ...(username ? { username } : {}) })
      .eq('id', userId);
  } catch {
    // The account works either way; they can name themselves in settings.
  }
}

/** Google's "G", in its four colours. */
function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  button: { width: '100%', height: 50 },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[3], borderRadius: radii.pill, borderWidth: 1 },
  googleLabel: { fontSize: 17, fontWeight: '600' },
  error: { borderWidth: 1, borderRadius: radii.lg, padding: spacing[3] },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], marginTop: spacing[2] },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  or: { fontSize: 11, fontWeight: '700', letterSpacing: 2.4 },
});
