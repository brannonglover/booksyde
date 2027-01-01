import { closeFoundBookNote, type FoundBookNote, getFoundBookNotes } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { Text } from '@/components/text';
import { ChromeMaxScale, DisplayFonts, DisplayMaxScale, LargeTextFrom } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

/** A long search, cut at a word, so what follows it isn't pushed out of the card. */
function shortened(query: string, max = 60) {
  return query.length <= max ? query : `${query.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

/**
 * "We found your book": a note for a reader whose search once came up empty,
 * now that we have the book. One at a time, newest first. Opening the book or
 * tapping "No thanks" puts it away for good. We post each one by hand (see
 * apps/web/scripts/found-books.mts); most readers never have one, so nothing
 * shows while it loads or if it can't.
 */
export function FoundBook({ userId, style }: { userId: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const router = useRouter();
  const largeText = useWindowDimensions().fontScale >= LargeTextFrom;
  const { data: notes, reload } = useAsync(supabase ? () => getFoundBookNotes(supabase!) : null, [userId]);
  // Put away here at once; the server hears about it meanwhile.
  const [closed, setClosed] = useState<number[]>([]);

  // Skip the first focus: useAsync has just loaded.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (focused) reload();
      else setFocused(true);
    }, [focused, reload]),
  );

  const note = notes?.find((n) => !closed.includes(n.id));
  if (!note) return null;

  function close(n: FoundBookNote, action: 'open' | 'dismiss') {
    setClosed((ids) => [...ids, n.id]);
    // If this fails the note is back next time, which does no harm.
    if (supabase) closeFoundBookNote(supabase, n.id).catch(() => {});
    capture(AnalyticsEvent.FoundBookAnswered, { work_id: n.work_id, action });
  }

  function open(n: FoundBookNote) {
    close(n, 'open');
    router.push({ pathname: '/book/[id]', params: { id: n.work_id } });
  }

  const cover = (
    <Pressable onPress={() => open(note)} accessible={false} importantForAccessibility="no-hide-descendants">
      <BookCover title={note.title} author={note.author ?? ''} src={note.cover_url} color={note.cover_color} width={72} />
    </Pressable>
  );
  const heading = (
    <>
      <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.label, { color: theme.accent }]}>
        WE FOUND YOUR BOOK
      </Text>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]} numberOfLines={2}>
        {note.title}
      </Text>
      {note.author ? (
        <Text style={[styles.author, { color: theme.textSecondary }]} numberOfLines={largeText ? 2 : 1}>
          {note.author}
        </Text>
      ) : null}
    </>
  );
  const message = (
    <>
      <Text style={[styles.why, { color: theme.textSecondary }]}>
        You searched for “{shortened(note.query)}” and we didn’t have it. Now we do.
      </Text>
      <View style={styles.actions}>
        <Pressable
          onPress={() => open(note)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`See ${note.title}`}
          style={({ pressed }) => [styles.see, { backgroundColor: theme.primary }, pressed && { opacity: 0.7 }]}
        >
          <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.button, { color: theme.primaryText }]}>
            See the book
          </Text>
        </Pressable>
        <Pressable
          onPress={() => close(note, 'dismiss')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`No thanks, put away the note about ${note.title}`}
          style={({ pressed }) => [styles.dismiss, pressed && { opacity: 0.6 }]}
        >
          <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.button, { color: theme.textSecondary }]}>
            No thanks
          </Text>
        </Pressable>
      </View>
    </>
  );

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.accent }, style]}>
      <View style={styles.row}>
        {cover}
        <View style={styles.body}>
          {heading}
          {largeText ? null : message}
        </View>
      </View>
      {largeText ? message : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing[4], borderWidth: 1, borderRadius: radii.lg },
  row: { flexDirection: 'row', gap: spacing[4] },
  body: { flex: 1, minWidth: 0 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 22, lineHeight: 26, marginTop: spacing[1] },
  author: { fontSize: 14, marginTop: 2 },
  why: { fontSize: 14, lineHeight: 20, marginTop: spacing[2] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2], marginTop: spacing[3] },
  see: { borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  dismiss: { paddingHorizontal: spacing[2], paddingVertical: spacing[2] },
  button: { fontSize: 14, fontWeight: '700' },
});
