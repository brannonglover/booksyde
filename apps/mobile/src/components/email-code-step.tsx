import { authErrorMessage, emailCodeSchema } from '@booksyde/shared';
import { spacing } from '@booksyde/theme';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormError, FormField, PrimaryButton } from '@/components/auth-form';
import { Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { captureAuth } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * Step two of joining or signing in by email: type the code we just sent. Signing up and
 * signing in show this once they've emailed one (the same flow as the website's).
 */
export function EmailCodeStep({
  flow,
  email,
  resend,
  onSignedIn,
  onStartOver,
  heardAbout,
}: {
  flow: 'signup' | 'signin';
  /** Signing up: how they found Booksyde, if they said (sign-up.tsx). */
  heardAbout?: string | null;
  email: string;
  /** Emails a new code; resolves to an error message, if any. */
  resend: () => Promise<string | null>;
  onSignedIn: () => void;
  onStartOver: () => void;
}) {
  const theme = useTheme();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  const verify = async () => {
    setError(null);
    const parsed = emailCodeSchema.safeParse(code);
    if (!parsed.success) return setCodeError(parsed.error.issues[0]?.message);
    setCodeError(undefined);
    if (!supabase) return;
    setBusy(true);
    const { data, error: authError } = await supabase.auth.verifyOtp({ email, token: parsed.data, type: 'email' });
    setBusy(false);
    if (authError || !data.session) return setCodeError(authError ? authErrorMessage(authError) : 'That code didn’t work. Try again?');
    if (data.user) captureAuth(data.user, flow, heardAbout ? { heard_about: heardAbout } : {});
    // A new reader: ask the website to send the welcome letter (fire and forget; a daily sweep catches misses).
    if (flow === 'signup' && data.user && Date.now() - new Date(data.user.created_at).getTime() < 60 * 60_000) {
      fetch(`${webUrl}/api/welcome`, { method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {});
    }
    onSignedIn();
  };

  const sendAgain = async () => {
    setResending(true);
    setNotice(null);
    const problem = await resend();
    setResending(false);
    if (problem) setError(problem);
    else {
      setError(null);
      setCode('');
      setNotice('We sent a new code. Use the one in the newest email.');
    }
  };

  const link = { color: theme.accent, fontWeight: '700' as const };
  return (
    <View style={{ gap: spacing[4] }}>
      <View style={{ gap: spacing[2] }}>
        <Text style={{ fontSize: 44 }}>✉️</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
          Check your email
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 23 }}>
          {flow === 'signin' ? 'If there’s an account for ' : 'We sent a code to '}
          <Text style={{ color: theme.text, fontWeight: '700' }}>{email}</Text>
          {flow === 'signin' ? ', we’ve sent it a code.' : '.'} Type it below to {flow === 'signup' ? 'finish joining' : 'sign in'}.
        </Text>
      </View>

      <FormError message={error} />
      {notice ? <Text style={{ color: theme.highlight, fontSize: 14 }}>{notice}</Text> : null}
      <FormField
        label="Code"
        value={code}
        onChangeText={setCode}
        placeholder="123456"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={10}
        autoFocus
        onSubmitEditing={verify}
        error={codeError}
        style={styles.code}
      />
      <PrimaryButton label={flow === 'signup' ? 'Start my shelf' : 'Sign in'} busy={busy} onPress={verify} />

      <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 21 }}>
        Can’t find it? Check your spam folder,{' '}
        <Text onPress={resending ? undefined : sendAgain} style={[link, resending && { opacity: 0.6 }]} accessibilityRole="button">
          {resending ? 'sending…' : 'send a new code'}
        </Text>
        , or{' '}
        <Text onPress={onStartOver} style={link} accessibilityRole="button">
          use a different email
        </Text>
        .
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: DisplayFonts.regular, fontSize: 36, lineHeight: 42 },
  code: { fontSize: 24, letterSpacing: 8, fontVariant: ['tabular-nums'] },
});
