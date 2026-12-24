import { bookshopUrl } from '@booksyde/shared';
import { spacing } from '@booksyde/theme';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';

/**
 * A quiet way to buy the book, under the shelf button. It's an affiliate link, so
 * the note about our commission has to stay beside it (FTC and Bookshop.org rules).
 * Opens in the reader's own browser, where they may already be signed in to
 * Bookshop.org and where our credit lasts if they come back to buy later.
 */
export function BuyLink({ workId, title, author, isbn }: { workId: string; title: string; author?: string; isbn: string | null }) {
  const theme = useTheme();
  const open = () => {
    capture(AnalyticsEvent.BuyLinkClicked, { work_id: workId, store: 'bookshop.org', opens: isbn ? 'book' : 'search' });
    Linking.openURL(bookshopUrl({ title, author, isbn })).catch(() => {});
  };
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={open}
        accessibilityRole="link"
        accessibilityLabel="Buy it on Bookshop.org"
        accessibilityHint="Opens in your browser"
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}
      >
        <Text style={[styles.label, { color: theme.text, textDecorationColor: theme.border }]}>Buy it on Bookshop.org ↗</Text>
      </Pressable>
      <Text style={[styles.note, { color: theme.textSecondary }]}>Supports local bookshops. We earn a commission.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  // Tall enough to tap comfortably, though it reads as a line of text.
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[3] },
  label: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  note: { fontSize: 12, textAlign: 'center', marginTop: -spacing[1] },
});
