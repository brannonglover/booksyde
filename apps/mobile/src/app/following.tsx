import { comingLabel, type FollowedAuthor, getFollowedAuthors, getFollowedUpcoming, getMyReminders, type Reminder, unfollowAuthor } from '@booksyde/shared';
import { palette, radii, spacing } from '@booksyde/theme';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { ReminderButton } from '@/components/reminder-button';
import { Link, Text } from '@/components/text';
import { VerifiedBadge } from '@/components/verified-badge';
import { BottomTabInset, DisplayFonts, DisplayMaxScale, MaxContentWidth } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/*
 * The authors a reader follows, and what's coming from them. Private: nobody
 * else sees who's on it. Mirrors apps/web/src/app/following.
 */

export default function FollowingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const client = supabase;
  const { data, error, reload } = useAsync(
    client && session
      ? async () => {
          const [authors, upcoming, reminders] = await Promise.all([getFollowedAuthors(client), getFollowedUpcoming(client), getMyReminders(client)]);
          return { authors, upcoming, reminders };
        }
      : null,
    [session?.user.id ?? null],
  );
  // They may have followed or unfollowed on an author's screen opened from here.
  useFocusEffect(useCallback(() => reload(), [reload]));

  if (!session || error || !data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        {!session ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={[styles.button, { backgroundColor: theme.primary }]}>
            <Text style={{ color: theme.primaryText, fontWeight: '700' }}>Sign in to see who you follow</Text>
          </Pressable>
        ) : error ? (
          <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>Couldn’t load your authors. Try again in a moment.</Text>
        ) : (
          <ActivityIndicator color={theme.highlight} />
        )}
      </View>
    );
  }

  const { authors, upcoming, reminders } = data;
  const heading = (text: string) => (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={DisplayMaxScale}
      style={[styles.heading, { color: theme.text, borderBottomColor: theme.border }]}
    >
      {text}
    </Text>
  );

  if (!authors.length && !reminders.length) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 16, lineHeight: 23 }}>
          Nobody yet. Follow an author from their page and we’ll tell you when they have a new book on the way.
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/search')} style={[styles.button, { backgroundColor: theme.primary }]}>
          <Text style={{ color: theme.primaryText, fontWeight: '700' }}>Find an author</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <View style={styles.content}>
        {authors.length ? heading('Coming up') : null}
        {!authors.length ? null : upcoming.length ? (
          upcoming.map((b) => (
            <Link key={b.id} href={{ pathname: '/book/[id]', params: { id: b.id } }} push asChild>
              <Pressable style={styles.row}>
                <BookCover title={b.title} author={b.author_name} src={b.cover_url} color={b.cover_color} width={56} />
                <View style={styles.words}>
                  <Text style={[styles.title, { color: theme.text }]}>{b.title}</Text>
                  <Text style={{ color: theme.text, fontSize: 14 }}>{b.author_name}</Text>
                  <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{comingLabel(b)}</Text>
                </View>
              </Pressable>
            </Link>
          ))
        ) : (
          <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
            Nothing with a date yet. When one of them has a book on the way, it’ll be here and in your news.
          </Text>
        )}
        {reminders.length ? (
          <>
            <View style={{ height: spacing[3] }} />
            {heading('We’ll tell you when they’re out')}
            {reminders.map((b) => (
              <ReminderRow key={b.id} book={b} />
            ))}
          </>
        ) : null}
        <View style={{ height: spacing[3] }} />
        {heading(`${authors.length} ${authors.length === 1 ? 'author' : 'authors'}`)}
        {authors.map((a) => (
          <AuthorRow key={a.id} author={a} onChange={reload} />
        ))}
      </View>
    </ScrollView>
  );
}

/** A book they've asked us about, whoever wrote it. */
function ReminderRow({ book: b }: { book: Reminder }) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <Link href={{ pathname: '/book/[id]', params: { id: b.id } }} push asChild>
        <Pressable style={styles.row}>
          <BookCover title={b.title} author={b.author_name} src={b.cover_url} color={b.cover_color} width={56} />
          <View style={styles.words}>
            <Text style={[styles.title, { color: theme.text }]}>{b.title}</Text>
            {b.author_name ? <Text style={{ color: theme.text, fontSize: 14 }}>{b.author_name}</Text> : null}
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{comingLabel(b)}</Text>
          </View>
        </Pressable>
      </Link>
      <ReminderButton workId={b.id} title={b.title} />
    </View>
  );
}

function AuthorRow({ author, onChange }: { author: FollowedAuthor; onChange: () => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const unfollow = async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      await unfollowAuthor(supabase, author.id);
      capture(AnalyticsEvent.AuthorUnfollowed, { author_id: author.id });
      onChange();
    } catch {
      Alert.alert('Couldn’t do that', 'Something went wrong. Try again?');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.row}>
      <Link href={{ pathname: '/author/[id]', params: { id: author.id } }} push asChild>
        <Pressable accessibilityRole="link" style={styles.person}>
          <View style={styles.portrait}>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.initial}>
              {author.name[0]}
            </Text>
            {author.photo_url ? (
              <Image source={{ uri: author.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessible={false} />
            ) : null}
          </View>
          <Text style={[styles.title, styles.words, { color: theme.text }]}>
            {author.name}
            {author.is_verified ? <VerifiedBadge size={16} /> : null}
          </Text>
        </Pressable>
      </Link>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Unfollow ${author.name}`}
        disabled={busy}
        onPress={unfollow}
        style={[styles.unfollow, { borderColor: theme.border, opacity: busy ? 0.6 : 1 }]}
      >
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>Unfollow</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[4], padding: spacing[6] },
  button: { minHeight: 44, justifyContent: 'center', borderRadius: radii.pill, paddingHorizontal: spacing[5] },
  scroll: { paddingBottom: BottomTabInset + spacing[8] },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[4], gap: spacing[4] },
  heading: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34, paddingBottom: spacing[3], borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  words: { flex: 1, gap: 2 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 20, lineHeight: 24 },
  portrait: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: palette.green },
  initial: { fontFamily: DisplayFonts.regular, fontSize: 24, color: palette.paper },
  unfollow: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[3] },
});
