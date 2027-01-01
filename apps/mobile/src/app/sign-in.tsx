import { authErrorMessage, emailSchema, fieldErrors, signInSchema, type FieldErrors, type SignInInput } from '@booksyde/shared';
import { spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AuthHeading, FormError, FormField, PrimaryButton, SecondaryButton } from '@/components/auth-form';
import { EmailCodeStep } from '@/components/email-code-step';
import { AgreeToTerms } from '@/components/agree-to-terms';
import { SocialSignIn } from '@/components/social-sign-in';
import { Link, Text } from '@/components/text';
import { MaxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

export default function SignInScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors<SignInInput>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  /** Emails a sign-in code. Resolves to an error message worth showing, if any. */
  const sendCode = async (address: string) => {
    if (!supabase) return 'Supabase isn’t configured. Copy .env.example to .env.local.';
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: false, emailRedirectTo: `${webUrl}/?from=app` },
    });
    // Only rate limits are worth saying: anything else would hint whether the account exists.
    return authError && /rate limit/i.test(authError.message) ? authErrorMessage(authError) : null;
  };

  const emailCode = async () => {
    setError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setErrors({ email: parsed.error.issues[0]?.message });
    setErrors({});
    setSendingCode(true);
    const problem = await sendCode(parsed.data);
    setSendingCode(false);
    if (problem) return setError(problem);
    setSentTo(parsed.data);
  };

  const submit = async () => {
    setError(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    if (!supabase) return setError('Supabase isn’t configured. Copy .env.example to .env.local.');
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword(parsed.data);
    setBusy(false);
    if (authError) return setError(authErrorMessage(authError));
    done();
  };

  if (sentTo) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.background }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <EmailCodeStep
            flow="signin"
            email={sentTo}
            resend={() => sendCode(sentTo)}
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
          kicker="Welcome back"
          title="Your chair is"
          accent="right where you left it"
          body="Sign in to pick up your shelves and your notes in the margins."
        />
        <AgreeToTerms doing="continuing" />
        <SocialSignIn form="signin" onSignedIn={done} />
        <FormError message={error} />
        <FormField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <FormField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={submit}
          error={errors.password}
          aside={
            <Pressable onPress={() => Linking.openURL(`${webUrl}/forgot-password`)} hitSlop={8}>
              <Text style={{ color: theme.accent, fontWeight: '700' }}>Forgot it?</Text>
            </Pressable>
          }
        />
        <PrimaryButton label="Sign in" busy={busy} onPress={submit} />
        <View style={styles.orRow}>
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <Text style={[styles.or, { color: theme.textSecondary }]}>OR</Text>
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
        </View>
        <SecondaryButton label="✉️  Email me a code instead" busy={sendingCode} onPress={emailCode} />
        <View style={styles.switchRow}>
          <Text style={{ color: theme.textSecondary }}>New here?</Text>
          <Link href="/sign-up" replace style={{ color: theme.accent, fontWeight: '700' }}>
            Start your shelf
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[5], paddingTop: spacing[6], gap: spacing[4] },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing[2], marginTop: spacing[3] },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  or: { fontSize: 11, fontWeight: '700', letterSpacing: 2.4 },
});
