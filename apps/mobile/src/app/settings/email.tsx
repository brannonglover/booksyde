import { type EmailSettings, getEmailSettings, NOTICE_SETTINGS, setEmailSettings } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { FormError } from '@/components/auth-form';
import { Loading } from '@/components/page-chrome';
import { Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/**
 * What we tell you, in your inbox here and by email. Each switch saves as
 * soon as it's flipped, like the phone's own settings. Mirrors
 * apps/web/src/app/settings/email.
 */

export default function EmailSettingsScreen() {
  const theme = useTheme();
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const { data: settings, error } = useAsync(supabase && userId ? () => getEmailSettings(supabase!, userId) : null, [userId]);

  if (settings && userId && !error) return <SettingsForm userId={userId} initial={settings} />;
  const message = !sessionLoading && !userId ? 'Sign in to change your notification settings.' : error ? 'Couldn’t load your notification settings.' : null;
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      {message ? (
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
          {message}
        </Text>
      ) : (
        <Loading />
      )}
    </View>
  );
}

const MONTHLY = {
  key: 'monthly_picks',
  label: 'Your next read, monthly',
  hint: 'Near the end of each month, a few ideas for your next book: the next in a series you’re reading, new books by authors you follow, what’s waiting on your Want to Read shelf, and picks close to the books you love. Also a note, now and then, when a book you searched for and we didn’t have arrives.',
} as const;

function SettingsForm({ userId, initial }: { userId: string; initial: EmailSettings }) {
  const theme = useTheme();
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // "Saved" fades back out after a moment.
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  async function flip(key: keyof EmailSettings) {
    if (!supabase || saving) return;
    const next = !values[key];
    setValues((v) => ({ ...v, [key]: next }));
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await setEmailSettings(supabase, userId, { [key]: next });
      setSaved(true);
    } catch {
      // Put the switch back where the server still has it.
      setValues((v) => ({ ...v, [key]: !next }));
      setError('We couldn’t save that. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const row = ({ key, label, hint }: { key: keyof EmailSettings; label: string; hint: string }) => (
    <Pressable
      key={key}
      onPress={() => flip(key)}
      disabled={saving}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: values[key], disabled: saving }}
      style={[styles.toggle, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>{label}</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>{hint}</Text>
      </View>
      <Switch value={values[key]} onValueChange={() => flip(key)} disabled={saving} trackColor={{ true: theme.primary }} accessibilityLabel={label} />
    </Pressable>
  );
  const heading = (text: string) => (
    <Text accessibilityRole="header" maxFontSizeMultiplier={DisplayMaxScale} style={[styles.heading, { color: theme.text }]}>
      {text}
    </Text>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 23 }}>
        Sign-in links and account emails always come through. The rest is up to you.
      </Text>

      <FormError message={error} />

      {heading('In your notifications here')}
      {NOTICE_SETTINGS.filter((s) => s.where === 'inbox').map(row)}
      {heading('By email')}
      {NOTICE_SETTINGS.filter((s) => s.where === 'email').map(row)}
      {row(MONTHLY)}

      <Text accessibilityLiveRegion="polite" style={[styles.status, { color: saved ? theme.primary : 'transparent' }]}>
        ✓ Saved
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[8] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34, textAlign: 'center' },
  heading: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 30, marginTop: spacing[2] },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.lg, padding: spacing[4] },
  status: { fontSize: 14, fontWeight: '600' },
});
