import {
  authErrorMessage,
  emailSignUpSchema,
  fieldErrors,
  freeUsernameFor,
  HEARD_ABOUT_OPTIONS,
  type HeardAbout,
  suggestUsername,
  type FieldErrors,
} from '@booksyde/shared';
import { palette, radii, spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AuthHeading, FormError, FormField, PrimaryButton } from '@/components/auth-form';
import { EmailCodeStep } from '@/components/email-code-step';
import { AgreeToTerms } from '@/components/agree-to-terms';
import { SocialSignIn } from '@/components/social-sign-in';
import { Link, Text } from '@/components/text';
import { DisplayFonts, MaxContentWidth, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { useGuestShelf } from '@/lib/guest-shelf';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * Joining takes a name and an email: we email a code, they type it back here, and they're in.
 * No password, and no username to invent (we pick one from their name; it's changeable in
 * settings). The same flow as the website's sign-up.
 */
export default function SignUpScreen() {
  const theme = useTheme();
  // Books they saved on this phone before joining (lib/guest-shelf.ts), which come with them.
  const savedBooks = useGuestShelf().length;
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors<{ displayName: string; email: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Optional. Apple doesn't say which ad led to an install, so this is how we know (lib/analytics.ts).
  const [heardAbout, setHeardAbout] = useState<HeardAbout | null>(null);
  const username = suggestUsername(displayName);

  /** Emails a code (again, for "send a new code"). Resolves to an error message, if any. */
  const sendCode = async (name: string, address: string) => {
    if (!supabase) return 'Supabase isn’t configured. Copy .env.example to .env.local.';
    const handle = await freeUsernameFor(supabase, name).catch(() => undefined);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: address,
      options: {
        shouldCreateUser: true,
        // Read by the handle_new_user trigger to create the profile.
        // heard_about is kept on the account too, so the answer outlives the analytics data.
        data: { display_name: name, ...(handle ? { username: handle } : {}), ...(heardAbout ? { heard_about: heardAbout } : {}) },
        // The button in the email opens a browser, so it lands on the website.
        emailRedirectTo: `${webUrl}/?from=app`,
      },
    });
    return authError ? authErrorMessage(authError) : null;
  };

  const submit = async () => {
    setError(null);
    const parsed = emailSignUpSchema.safeParse({ displayName, email });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    const problem = await sendCode(parsed.data.displayName, parsed.data.email);
    setBusy(false);
    if (problem) return setError(problem);
    capture(AnalyticsEvent.SignUpCodeSent, heardAbout ? { heard_about: heardAbout } : {});
    setDisplayName(parsed.data.displayName);
    setSentTo(parsed.data.email);
  };

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (sentTo) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.background }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <EmailCodeStep
            flow="signup"
            email={sentTo}
            heardAbout={heardAbout}
            resend={() => sendCode(displayName, sentTo)}
            onSignedIn={done}
            onStartOver={() => setSentTo(null)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <AuthHeading
          kicker="Join Booksyde"
          title="Start your"
          accent="shelf"
          body="Track what you read, find your next favorite by mood, and swap notes with readers like you."
        />
        {/* Up top, so a reader who joined on the web sees the way in before the form. */}
        <View style={styles.switchRow}>
          <Text style={{ color: theme.textSecondary }}>Already a member?</Text>
          <Link href="/sign-in" replace style={{ color: theme.accent, fontWeight: '700' }}>
            Sign in
          </Link>
        </View>

        {/* Their profile card fills itself in as they type, as their profile will show it. */}
        <View style={styles.plateOuter}>
          <View style={styles.plateInner}>
            <Text style={styles.plateLabel}>READER</Text>
            <View style={styles.monogram}>
              <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.monogramText}>{(displayName.trim() || '?').charAt(0).toUpperCase()}</Text>
            </View>
            <Text maxFontSizeMultiplier={DisplayMaxScale} numberOfLines={1} style={[styles.plateName, !displayName && styles.placeholder]}>
              {displayName || 'Your name here'}
            </Text>
            <Text numberOfLines={1} style={[styles.plateHandle, !username && styles.placeholder]}>
              @{username || 'your_username'}
            </Text>
            <Text style={styles.since}>A MEMBER SINCE TODAY</Text>
          </View>
        </View>

        {savedBooks ? (
          <Text style={[styles.saved, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            📚 The {savedBooks === 1 ? 'book' : `${savedBooks} books`} you saved will be on your shelf when you join.
          </Text>
        ) : null}
        <View style={{ gap: spacing[2] }}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>HOW DID YOU FIND BOOKSYDE? (OPTIONAL)</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {HEARD_ABOUT_OPTIONS.map(({ value, label }) => {
              const on = heardAbout === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setHeardAbout(on ? null : value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={({ pressed }) => [
                    styles.chip,
                    { borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.primary : theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Text style={{ color: on ? theme.primaryText : theme.text, fontSize: 14, fontWeight: on ? '700' : '500' }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {/* Above every way to join, so it covers them all. */}
        <AgreeToTerms doing="joining" />
        {/* Below the question, so an Apple or Google sign-up still carries the answer. */}
        <SocialSignIn form="signup" heardAbout={heardAbout} onSignedIn={done} />
        <FormError message={error} />
        <FormField
          label="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Margot Okafor"
          autoComplete="name"
          textContentType="name"
          error={errors.displayName}
        />
        <FormField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          onSubmitEditing={submit}
          error={errors.email}
          hint="We’ll email you a code to type in. No password needed."
        />
        <PrimaryButton label="Email me a code" busy={busy} onPress={submit} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 12 }}>
          Free forever. No ads, no selling your reading history.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** The default bookplate ink ("Library green") until the reader picks their own. */
const PlateInk = '#2D4A3E';

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[5], paddingTop: spacing[6], gap: spacing[4] },
  saved: { fontSize: 15, lineHeight: 21, borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[3], padding: spacing[6] },
  inboxTitle: { fontFamily: DisplayFonts.regular, fontSize: 36 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing[2], marginTop: spacing[2] },
  // Mirrors the bookplate on app/u/[username].tsx, in the default Library green ink.
  plateOuter: {
    backgroundColor: '#FBF5E8',
    borderRadius: 3,
    padding: 6,
    marginVertical: spacing[2],
    transform: [{ rotate: '-1.5deg' }],
    shadowColor: '#1F1B16',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  plateInner: { borderWidth: 3, borderRadius: 2, borderColor: PlateInk, alignItems: 'center', gap: spacing[1], paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  plateLabel: { color: PlateInk, fontSize: 10, fontWeight: '800', letterSpacing: 5 },
  monogram: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: palette.gilt, backgroundColor: PlateInk, alignItems: 'center', justifyContent: 'center', marginVertical: spacing[1] },
  monogramText: { color: palette.paper, fontFamily: DisplayFonts.regular, fontSize: 26 },
  plateName: { color: palette.ink, fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34, textAlign: 'center' },
  plateHandle: { color: palette.ink, opacity: 0.7, fontSize: 13 },
  placeholder: { opacity: 0.4 },
  since: { color: palette.ink, opacity: 0.6, fontSize: 9, fontWeight: '700', letterSpacing: 2, marginTop: spacing[1] },
});
