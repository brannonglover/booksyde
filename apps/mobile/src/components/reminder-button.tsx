import { getReminder, setReminder } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** On a book still to come: asks us to say when it's out. As on the web (apps/web/src/components/reminder-button.tsx). */
export function ReminderButton({ workId, title }: { workId: string; title: string }) {
  const theme = useTheme();
  const router = useRouter();
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supabase || !userId) return;
    let live = true;
    getReminder(supabase, workId)
      .then((r) => live && setOn(Boolean(r)))
      .catch(() => live && setOn(false));
    return () => {
      live = false;
    };
  }, [workId, userId]);

  if (!supabase || loading) return null;
  const client = supabase;
  const active = Boolean(userId && on);

  async function press() {
    if (!userId) return router.push('/sign-in');
    setBusy(true);
    setFailed(false);
    try {
      await setReminder(client, workId, !active);
      if (!active) capture(AnalyticsEvent.AuthorReleaseReminderEnabled, { work_id: workId });
      setOn(!active);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const label = !userId ? 'Sign in to hear when it’s out' : active ? '✓ We’ll tell you when it’s out' : 'Tell me when it’s out';
  return (
    <View style={{ gap: spacing[2] }}>
      <Pressable
        onPress={press}
        disabled={busy || (Boolean(userId) && on === null)}
        accessibilityRole="button"
        accessibilityState={{ selected: active, disabled: busy }}
        accessibilityLabel={`${label}: ${title}`}
        style={({ pressed }) => [styles.button, { borderColor: pressed ? theme.accent : theme.border, opacity: busy ? 0.6 : 1 }]}
      >
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
      </Pressable>
      {failed ? <Text style={{ color: theme.accent, textAlign: 'center', fontSize: 14 }}>That didn’t work. Try again?</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[4] },
});
