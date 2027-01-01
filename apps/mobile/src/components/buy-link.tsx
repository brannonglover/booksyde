import { bookshopUrl, countBuyClick, type linksFromAuthors } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

export type AuthorLink = ReturnType<typeof linksFromAuthors>[number];

/**
 * A quiet way to buy the book, under the shelf button. It's an affiliate link, so
 * the note about our commission has to stay beside it (FTC and Bookshop.org rules).
 * Opens in the reader's own browser, where they may already be signed in to
 * Bookshop.org and where our credit lasts if they come back to buy later.
 */
export function BuyLink({
  workId,
  title,
  author,
  isbn,
  coming,
  fromAuthors,
}: {
  workId: string;
  title: string;
  author?: string;
  isbn: string | null;
  coming: boolean;
  fromAuthors: AuthorLink[];
}) {
  const theme = useTheme();
  const open = (store: string, opens: string, url: string) => {
    capture(AnalyticsEvent.BuyLinkClicked, { work_id: workId, store, opens });
    // Towards the book's daily total, which its author can see.
    if (supabase) void countBuyClick(supabase, workId);
    Linking.openURL(url).catch(() => {});
  };
  const shop = (label: string, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Opens in your browser"
      style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.label, { color: theme.text, textDecorationColor: theme.border }]}>{label} ↗</Text>
    </Pressable>
  );
  return (
    <View style={styles.wrap}>
      {/* The author's own shops. Nothing in it for us, so they sit apart from the note about commission. */}
      {fromAuthors.length ? (
        <View style={[styles.authors, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.kicker, { color: theme.textSecondary }]}>FROM THE AUTHOR</Text>
          {fromAuthors.map((l) => shop(l.label, () => open('author', 'book', l.url)))}
        </View>
      ) : null}
      {shop(`${coming ? 'Look for it' : 'Buy it'} on Bookshop.org`, () => open('bookshop.org', isbn ? 'book' : 'search', bookshopUrl({ title, author, isbn })))}
      <Text style={[styles.note, { color: theme.textSecondary }]}>Supports local bookshops. We earn a commission.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', alignSelf: 'stretch' },
  authors: { alignSelf: 'stretch', marginTop: spacing[2], alignItems: 'center', borderWidth: 1, borderRadius: radii.lg, paddingTop: spacing[3], paddingBottom: spacing[1], marginBottom: spacing[2] },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  // Tall enough to tap comfortably, though it reads as a line of text.
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[3] },
  label: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  note: { fontSize: 12, textAlign: 'center', marginTop: -spacing[1] },
});
