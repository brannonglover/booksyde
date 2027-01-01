import { blockReader, CONTENT_REPORT_REASONS, type ContentReportReason, type ReportTarget, reportContent } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { confirm, notify } from '@/components/page-chrome';
import { Text, TextInput } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * Report and block (App Store guideline 1.2), for club posts, reviews and
 * profiles. The database hides what you've reported and whoever you've
 * blocked from then on; the callbacks let a screen hide them straight away.
 * Mirrors apps/web/src/components/safety-menu.tsx.
 */

export type SafetyTarget = { type: ReportTarget; id: string; author: { id: string; username: string } };

const nouns: Record<ReportTarget, string> = { club_post: 'post', review: 'review', profile: 'profile' };

export function blockMessage(username: string) {
  return `You won’t see @${username}’s posts, reviews or shelves, and neither of you will be able to follow the other. They won’t be told. You can unblock them from your profile, under Blocked readers.`;
}

/** Ask, then block. Resolves true once blocked. */
export async function confirmBlock(author: { id: string; username: string }) {
  if (!supabase) return false;
  if (!(await confirm(`Block @${author.username}?`, 'Block', blockMessage(author.username)))) return false;
  try {
    await blockReader(supabase, author.id);
    return true;
  } catch {
    notify('We couldn’t block that reader. Please try again.');
    return false;
  }
}

/** Ask the website to email the team. Best effort: the report is already saved and hidden. */
async function tellTheTeam(reportId: string) {
  try {
    const { data } = await supabase!.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch(`${webUrl}/api/reports`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId }),
    });
  } catch {
    // The team still sees it in the reports table.
  }
}

/**
 * `open(target)` shows Report / Block for something another reader wrote.
 * Render `sheet` once in the screen.
 */
export function useSafetySheet({
  onReported,
  onBlocked,
}: {
  /** The item's id, to hide it now. */
  onReported?: (target: SafetyTarget) => void;
  /** The reader's id, to hide their things now. */
  onBlocked?: (userId: string) => void;
}) {
  const [target, setTarget] = useState<SafetyTarget | null>(null);
  const [step, setStep] = useState<'menu' | 'reasons' | 'done'>('menu');

  const open = (next: SafetyTarget, start: 'menu' | 'reasons' = 'menu') => {
    setStep(start);
    setTarget(next);
  };
  const close = () => setTarget(null);

  async function block() {
    const t = target;
    close();
    // iOS drops an alert raised while a modal is still sliding away.
    if (Platform.OS === 'ios') await new Promise((resolve) => setTimeout(resolve, 450));
    if (t && (await confirmBlock(t.author))) onBlocked?.(t.author.id);
  }

  const sheet = (
    <SafetySheet
      target={target}
      step={step}
      onReport={() => setStep('reasons')}
      onReported={() => {
        setStep('done');
        if (target) onReported?.(target);
      }}
      onBlock={block}
      onClose={close}
    />
  );
  return { open, sheet };
}

function SafetySheet({
  target,
  step,
  onReport,
  onReported,
  onBlock,
  onClose,
}: {
  target: SafetyTarget | null;
  step: 'menu' | 'reasons' | 'done';
  onReport: () => void;
  onReported: () => void;
  onBlock: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ContentReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A fresh form each time the sheet opens on something new.
  const [formFor, setFormFor] = useState<string | null>(null);
  if (target && formFor !== target.id) {
    setFormFor(target.id);
    setReason(null);
    setDetails('');
    setError(null);
  }

  const noun = target ? nouns[target.type] : '';
  const username = target?.author.username ?? '';

  async function send() {
    if (!target || !supabase) return;
    if (!reason) {
      setError('Choose a reason.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { id } = await reportContent(supabase, { targetType: target.type, targetId: target.id, reason, details });
      if (id) void tellTheTeam(id);
      onReported();
    } catch {
      setError('We couldn’t send that report. Please try again, or email support@booksyde.co.');
    } finally {
      setBusy(false);
    }
  }

  const row = (label: string, onPress: () => void, color = theme.text) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}
    >
      <Text style={[styles.rowText, { color }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={target !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.avoider} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: theme.backgroundSelected, borderColor: theme.border, paddingBottom: insets.bottom + spacing[3] }]}
          accessibilityViewIsModal
        >
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
          {step === 'menu' ? (
            <>
              <Text style={[styles.kicker, { color: theme.textSecondary }]}>@{username.toUpperCase()}</Text>
              {row(`Report this ${noun}`, onReport)}
              {row(`Block @${username}`, onBlock, theme.accent)}
              {row('Cancel', onClose, theme.textSecondary)}
            </>
          ) : step === 'reasons' ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing[1] }}>
              <Text style={[styles.kicker, { color: theme.textSecondary }]}>REPORT</Text>
              <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
                What’s wrong with this {noun}?
              </Text>
              <Text style={[styles.note, { color: theme.textSecondary }]}>Only the Booksyde team sees reports. @{username} isn’t told who sent it.</Text>
              {CONTENT_REPORT_REASONS.map((r) => {
                const chosen = reason === r.value;
                return (
                  <Pressable
                    key={r.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: chosen }}
                    onPress={() => setReason(r.value)}
                    style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}
                  >
                    <Text style={[styles.rowText, { color: theme.text }]}>{r.label}</Text>
                    {chosen ? <Text style={[styles.rowText, { color: theme.accent }]}>✓</Text> : null}
                  </Pressable>
                );
              })}
              <TextInput
                value={details}
                onChangeText={setDetails}
                multiline
                maxLength={1000}
                placeholder="Anything else we should know? (optional)"
                placeholderTextColor={`${theme.textSecondary}88`}
                accessibilityLabel="Anything else we should know"
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
              />
              {error ? <Text style={[styles.note, { color: theme.accent }]}>{error}</Text> : null}
              <View style={styles.buttons}>
                <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, { borderColor: theme.border }]}>
                  <Text style={{ color: theme.text, fontWeight: '700' }}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={send}
                  disabled={busy}
                  style={[styles.button, { backgroundColor: theme.primary, borderColor: theme.primary, opacity: busy ? 0.6 : 1 }]}
                >
                  {busy ? <ActivityIndicator color={theme.primaryText} /> : null}
                  <Text style={{ color: theme.primaryText, fontWeight: '700' }}>{busy ? 'Sending…' : 'Send report'}</Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <>
              <Text style={[styles.kicker, { color: theme.textSecondary }]}>REPORT SENT</Text>
              <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
                Thanks for telling us
              </Text>
              <Text style={[styles.note, { color: theme.textSecondary }]}>
                {target?.type === 'profile'
                  ? `We’ll look at @${username}’s profile within a day and take it down if it breaks our rules.`
                  : `We’ve hidden this ${noun} for you. We’ll look at it within a day and remove it if it breaks our rules.`}
              </Text>
              {row(`Block @${username} too`, onBlock, theme.accent)}
              {row('Done', onClose)}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** The "···" that opens the sheet. */
export function SafetyButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ color: theme.textSecondary, fontSize: 18, fontWeight: '800', letterSpacing: 1 }}>···</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(31,27,22,0.45)' },
  avoider: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[3],
    paddingTop: spacing[2],
    maxWidth: 560,
    maxHeight: '90%',
    width: '100%',
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: spacing[3] },
  kicker: { fontSize: 11, fontWeight: '600', letterSpacing: 2, paddingHorizontal: spacing[3], paddingBottom: spacing[1] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 26, paddingHorizontal: spacing[3], marginBottom: spacing[1] },
  note: { fontSize: 15, lineHeight: 21, paddingHorizontal: spacing[3], paddingBottom: spacing[2] },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    borderRadius: radii.md,
  },
  rowText: { fontSize: 17 },
  input: {
    marginHorizontal: spacing[3],
    marginTop: spacing[2],
    minHeight: 72,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    fontSize: 16,
    textAlignVertical: 'top',
  },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing[2], padding: spacing[3] },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
});
