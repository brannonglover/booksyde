import { formatRating } from '@booksyde/shared';
import { spacing } from '@booksyde/theme';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { Link, Text } from '@/components/text';
import { DisplayFonts } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useQuickShelf } from '@/hooks/use-quick-shelf';

export type ShelfBook = {
  id: string;
  title: string;
  cover_url: string | null;
  cover_color: string | null;
  avg_rating: number | string | null;
  ratings_count?: number | null;
  /** Said in place of a rating, e.g. when it comes out. */
  note?: string | null;
};

const COVER = 104;

/** Covers standing on a wooden plank that scrolls sideways, with titles and ratings beneath. */
export function Bookshelf({ books }: { books: ShelfBook[] }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const quick = useQuickShelf();
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
        {books.map((w, i) => (
          <Link key={w.id} href={{ pathname: '/book/[id]', params: { id: w.id } }} asChild>
            <Pressable
              style={styles.slot}
              accessibilityLabel={w.title}
              accessibilityHint="Press and hold to put it on a shelf"
              onLongPress={() => quick.open(w)}
              delayLongPress={400}
            >
              <View style={[styles.standing, { transform: [{ rotate: i % 3 === 1 ? '-2deg' : i % 3 === 2 ? '1deg' : '0deg' }] }]}>
                <BookCover title={w.title} author="" src={w.cover_url} color={w.cover_color} width={COVER} />
              </View>
              {/* Each slot carries its stretch of the plank, so together they make one shelf. */}
              <View style={[styles.plank, { backgroundColor: dark ? '#6E543B' : '#8A6A4A' }]} />
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
                {w.title}
              </Text>
              {w.note ? (
                <Text style={{ color: theme.textSecondary, fontSize: 12, textAlign: 'center' }}>{w.note}</Text>
              ) : w.ratings_count === 0 ? null : (
                <Text style={{ color: theme.textSecondary, fontSize: 12, textAlign: 'center' }}>★ {formatRating(Number(w.avg_rating))}</Text>
              )}
            </Pressable>
          </Link>
        ))}
      </ScrollView>
      {quick.sheet}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { marginHorizontal: -spacing[4] },
  row: { paddingHorizontal: spacing[4] },
  slot: { width: COVER + spacing[4] },
  standing: { alignItems: 'center', paddingHorizontal: spacing[2], paddingTop: spacing[2] },
  plank: { height: 10, marginBottom: spacing[3] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 17, lineHeight: 19, textAlign: 'center', paddingHorizontal: spacing[1] },
});
