import { describeNotice, formatDay, getNotices, markNoticesRead, type Notice } from '@booksyde/shared';
import { palette, radii, spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { Link, Text } from '@/components/text';
import { BottomTabInset, DisplayFonts, DisplayMaxScale, MaxContentWidth } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/*
 * A reader's inbox: updates and new books from authors they follow, and books
 * they asked to hear about. Opening it marks everything read; what was new
 * stays marked until they leave. Mirrors apps/web/src/app/notifications.
 */

const PAGE = 30;

export default function NotificationsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const { data, error, loading, reload } = useAsync(supabase && userId ? () => getNotices(supabase!, { limit: PAGE }) : null, [userId]);
  const [older, setOlder] = useState<{ from: Notice[]; notices: Notice[]; done: boolean } | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    // Still unread next time if this fails, which does no harm.
    if (supabase && data?.length) void markNoticesRead(supabase).catch(() => {});
  }, [data]);

  const button = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, { backgroundColor: theme.primary }]}>
      <Text style={{ color: theme.primaryText, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  if (sessionLoading || !session || error || !data?.length) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        {!sessionLoading && !session ? (
          button('Sign in to see what’s new', () => router.push('/sign-in'))
        ) : error ? (
          <>
            <Text style={[styles.note, { color: theme.textSecondary }]}>Couldn’t load your notifications.</Text>
            {button('Try again', reload)}
          </>
        ) : data ? (
          <>
            <Text style={[styles.note, { color: theme.textSecondary }]}>
              Nothing yet. Follow an author, or ask to be told when a book comes out, and you’ll hear about it here.
            </Text>
            {button('Find something to look forward to', () => router.push('/discover'))}
          </>
        ) : (
          <ActivityIndicator color={theme.highlight} />
        )}
      </View>
    );
  }

  // Older pages belong to the first page they were fetched after.
  const more = older?.from === data ? older : null;
  const known = new Set(data.map((n) => n.id));
  const notices = [...data, ...(more?.notices.filter((n) => !known.has(n.id)) ?? [])];
  const done = more ? more.done : data.length < PAGE;
  const loadOlder = async () => {
    if (done || fetching || !supabase) return;
    setFetching(true);
    try {
      const next = await getNotices(supabase, { limit: PAGE, skip: data.length + (more?.notices.length ?? 0) });
      setOlder({ from: data, notices: [...(more?.notices ?? []), ...next], done: next.length < PAGE });
    } catch {
      setOlder({ from: data, notices: more?.notices ?? [], done: true });
    } finally {
      setFetching(false);
    }
  };
  const now = new Date();
  return (
    <FlatList
      data={notices}
      keyExtractor={(n) => n.id}
      renderItem={({ item }) => <Row notice={item} now={now} />}
      onEndReached={loadOlder}
      refreshing={loading}
      onRefresh={reload}
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.list}
      ListFooterComponent={
        <Link href="/settings/email" style={[styles.settings, { color: theme.accent }]}>
          Choose what you hear about
        </Link>
      }
    />
  );
}

function Row({ notice: n, now }: { notice: Notice; now: Date }) {
  const theme = useTheme();
  const { kicker, title, line, update } = describeNotice(n, now);
  return (
    <Link
      href={
        update
          ? { pathname: '/updates/[author]', params: { author: update.authorId, update: update.id } }
          : { pathname: '/book/[id]', params: { id: n.work_id } }
      }
      push
      asChild
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${n.read_at ? '' : 'New. '}${kicker}. ${title}. ${line}`}
        onPress={() => capture(AnalyticsEvent.NotificationOpened, { kind: n.kind })}
        style={StyleSheet.flatten([styles.row, { borderColor: n.read_at ? theme.border : theme.accent, backgroundColor: theme.backgroundElement }])}
      >
        {n.work_id ? (
          <BookCover title={n.work_title} author={n.author_name ?? ''} src={n.cover_url} color={n.cover_color} width={52} />
        ) : (
          <View style={styles.initial}>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.letter}>
              {n.author_name?.[0]}
            </Text>
          </View>
        )}
        <View style={styles.words}>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
            {n.read_at ? null : <Text style={{ color: theme.accent, fontWeight: '700' }}>New · </Text>}
            {kicker}
          </Text>
          <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          {line ? (
            <Text numberOfLines={2} style={{ color: theme.text, fontSize: 14, lineHeight: 20 }}>
              {line}
            </Text>
          ) : null}
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{formatDay(n.created_at)}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[4], padding: spacing[6] },
  note: { textAlign: 'center', fontSize: 16, lineHeight: 23 },
  button: { minHeight: 44, justifyContent: 'center', borderRadius: radii.pill, paddingHorizontal: spacing[5] },
  list: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[4], gap: spacing[3], paddingBottom: BottomTabInset + spacing[8] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], borderWidth: 1, borderRadius: radii.lg, padding: spacing[4] },
  words: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 20, lineHeight: 24 },
  initial: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.green },
  letter: { fontFamily: DisplayFonts.regular, fontSize: 24, color: palette.paper },
  settings: { textAlign: 'center', fontWeight: '700', paddingVertical: spacing[4] },
});
