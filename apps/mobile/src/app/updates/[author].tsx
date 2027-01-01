import { getAuthor, getAuthorUpdates } from '@booksyde/shared';
import { spacing } from '@booksyde/theme';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AuthorUpdateCard } from '@/components/author-update';
import { Link, Text } from '@/components/text';
import { VerifiedBadge } from '@/components/verified-badge';
import { BottomTabInset, DisplayFonts, DisplayMaxScale, MaxContentWidth } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

/**
 * Everything an author has posted, newest first. Opened from a notice or a
 * news card, `update` says which: that one goes to the top. Mirrors
 * apps/web/src/app/authors/[id]/updates.
 */
export default function UpdatesScreen() {
  const { author: id, update } = useLocalSearchParams<{ author: string; update?: string }>();
  const theme = useTheme();
  const client = supabase;
  const { data, error } = useAsync(
    client
      ? async () => {
          const [author, updates] = await Promise.all([getAuthor(client, id), getAuthorUpdates(client, id, 100)]);
          return { author, updates };
        }
      : null,
    [id],
  );
  if (!client || error || !data?.author) {
    const waiting = client && !error && !data;
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        {waiting ? (
          <ActivityIndicator color={theme.highlight} />
        ) : (
          <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>Couldn’t load these. Try again in a moment.</Text>
        )}
      </View>
    );
  }
  const { author, updates } = data;
  const asked = updates.find((u) => u.id === update);
  const rest = updates.filter((u) => u !== asked);
  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ paddingBottom: BottomTabInset + spacing[8] }} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <Link href={{ pathname: '/author/[id]', params: { id: author.id } }} style={[styles.name, { color: theme.text }]} maxFontSizeMultiplier={DisplayMaxScale}>
          {author.name}
          {author.is_verified ? <VerifiedBadge size={20} /> : null}
        </Link>
        {update && !asked ? <Text style={{ color: theme.textSecondary, fontSize: 15 }}>That update isn’t up any more.</Text> : null}
        {asked ? <AuthorUpdateCard update={asked} author={author.name} highlight /> : null}
        {rest.map((u) => (
          <AuthorUpdateCard key={u.id} update={u} author={author.name} />
        ))}
        {!updates.length ? (
          <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 23 }}>
            Nothing here at the moment. Follow {author.name} and we’ll tell you when there is.
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6] },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[4], gap: spacing[4] },
  name: { fontFamily: DisplayFonts.regular, fontSize: 36, lineHeight: 42 },
});
