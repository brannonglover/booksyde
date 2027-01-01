import { announcementLabel, type AuthorUpdate, formatDay, REPORT_REASONS, reportAnnouncement, type ReportReason } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { FormField, PrimaryButton } from '@/components/auth-form';
import { BookCover } from '@/components/book-cover';
import { Link, Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** An author's update in full: their words, a picture, the book it's about and a link out. As on the web. */
export function AuthorUpdateCard({ update: u, author, highlight = false }: { update: AuthorUpdate; author: string; highlight?: boolean }) {
  const theme = useTheme();
  // Its shape isn't known until it loads.
  const [ratio, setRatio] = useState(4 / 3);
  const link = u.link_url;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: highlight ? theme.accent : theme.border }]}>
      <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
        <Text style={[styles.kind, { color: theme.accent }]}>{announcementLabel(u.kind).toUpperCase()}</Text> · {formatDay(u.published_at!)}
      </Text>
      {u.title ? (
        <Text accessibilityRole="header" maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
          {u.title}
        </Text>
      ) : null}
      {u.image_url ? (
        <Image
          source={{ uri: u.image_url }}
          accessibilityLabel={`Picture from ${author}`}
          onLoad={(e) => e.source.height > 0 && setRatio(Math.max(0.6, e.source.width / e.source.height))}
          style={[styles.picture, { aspectRatio: ratio }]}
          contentFit="contain"
          transition={150}
        />
      ) : null}
      <Text selectable style={[styles.body, { color: theme.text }]}>
        {u.body}
      </Text>
      {link ? (
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Opens in your browser"
          onPress={() => Linking.openURL(link).catch(() => {})}
          style={styles.quiet}
        >
          <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 16 }}>{link.replace(/^https:\/\/(www\.)?/, '').split('/')[0]} ↗</Text>
        </Pressable>
      ) : null}
      {u.book ? (
        <Link href={{ pathname: '/book/[id]', params: { id: u.book.id } }} push asChild>
          <Pressable
            accessibilityLabel={u.book.title}
            style={StyleSheet.flatten([styles.book, { borderColor: theme.border, backgroundColor: theme.backgroundSelected }])}
          >
            <BookCover title={u.book.title} author={author} src={u.book.cover_url} color={u.book.cover_color} width={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.bookTitle, { color: theme.text }]}>{u.book.title}</Text>
              {u.coming ? <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{u.coming}</Text> : null}
            </View>
          </Pressable>
        </Link>
      ) : null}
      <Report id={u.id} />
    </View>
  );
}

const PROBLEMS: Record<string, string> = {
  not_there: 'This one can’t be reported: it’s yours, or it’s already gone.',
  too_many_reports: 'You’ve sent a lot of reports today. We’ll get to those first.',
};

/** A quiet way to tell us about an update. An admin looks at each one; the author isn't told who. */
function Report({ id }: { id: string }) {
  const theme = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const [state, setState] = useState<'closed' | 'open' | 'busy' | 'sent'>('closed');
  const [reason, setReason] = useState<ReportReason>('spam');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  if (state === 'sent') return <Text style={{ color: theme.textSecondary, fontSize: 14 }}>Thank you. We’ll take a look.</Text>;
  if (state === 'closed') {
    return (
      <Pressable accessibilityRole="button" onPress={() => (session ? setState('open') : router.push('/sign-in'))} style={styles.quiet}>
        <Text style={{ color: theme.textSecondary, fontSize: 14, textDecorationLine: 'underline' }}>Report</Text>
      </Pressable>
    );
  }
  const send = async () => {
    if (!supabase) return;
    setState('busy');
    setError(undefined);
    try {
      await reportAnnouncement(supabase, id, reason, note);
      setState('sent');
    } catch (e) {
      setError(PROBLEMS[e instanceof Error ? e.message : ''] ?? 'That didn’t send. Please try again.');
      setState('open');
    }
  };
  return (
    <View style={[styles.report, { borderColor: theme.border }]}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What’s wrong with it?">
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>What’s wrong with it?</Text>
        {REPORT_REASONS.map((r) => (
          <Pressable
            key={r.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: r.value === reason }}
            onPress={() => setReason(r.value)}
            style={styles.reason}
          >
            <View style={[styles.dot, { borderColor: r.value === reason ? theme.primary : theme.border, borderWidth: r.value === reason ? 6 : 1.5 }]} />
            <Text style={{ color: theme.text, fontSize: 16 }}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
      <FormField label="Anything else? (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} error={error} />
      <PrimaryButton label="Send report" busy={state === 'busy'} onPress={send} />
      <Pressable accessibilityRole="button" onPress={() => setState('closed')} style={[styles.quiet, { alignSelf: 'center' }]}>
        <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Never mind</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing[3], borderWidth: 1, borderRadius: radii.lg, padding: spacing[4] },
  kind: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 30 },
  picture: { width: '100%', borderRadius: radii.md },
  body: { fontSize: 16, lineHeight: 24 },
  quiet: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  book: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], borderWidth: 1, borderRadius: radii.lg, padding: spacing[3] },
  bookTitle: { fontFamily: DisplayFonts.regular, fontSize: 19, lineHeight: 23 },
  report: { gap: spacing[3], borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing[3] },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 44 },
  dot: { width: 20, height: 20, borderRadius: 10 },
});
