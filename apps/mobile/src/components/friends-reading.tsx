import {
  describeFriendRead,
  describeSuggestion,
  findReadersCopy,
  follow,
  friendName,
  type FriendRead,
  friendReadWhen,
  getFriendsReading,
  type ReaderSuggestion,
} from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BookCover } from '@/components/book-cover';
import { Grid } from '@/components/grid';
import { SectionHeading } from '@/components/page-chrome';
import { Stars } from '@/components/stars';
import { Text, TextInput } from '@/components/text';
import { ChromeMaxScale, DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

/**
 * "What your friends are reading", as on the web: the latest books from the
 * readers you follow, or a way to find some. Nothing while it loads or if it can't.
 */
export function FriendsReadingSection({ userId, numeral }: { userId: string; numeral: string }) {
  const { md } = useBreakpoint();
  const { data: friends, reload } = useAsync(supabase ? () => getFriendsReading(supabase!, 6) : null, [userId]);

  // Coming back from following someone should show their books. Skip the first focus: useAsync has just loaded.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (focused) reload();
      else setFocused(true);
    }, [focused, reload]),
  );

  if (!friends) return null;
  const now = new Date();
  return (
    <>
      <SectionHeading numeral={numeral}>What your friends are reading</SectionHeading>
      {friends.reads.length ? (
        <Grid columns={md ? 2 : 1} gap={spacing[3]}>
          {friends.reads.map((read) => (
            <FriendCard key={read.key} read={read} now={now} />
          ))}
        </Grid>
      ) : (
        <FindReaders
          followsAnyone={friends.followsAnyone}
          suggestions={friends.suggestions}
          hasOpenClubs={friends.hasOpenClubs}
          onFollowed={reload}
        />
      )}
    </>
  );
}

/** The card opens the book; the reader's name opens their profile. */
function FriendCard({ read, now }: { read: FriendRead; now: Date }) {
  const theme = useTheme();
  const router = useRouter();
  const { reader, work, author, rating } = read;
  const name = friendName(reader);
  const did = describeFriendRead(read);
  const when = friendReadWhen(read.at, now);

  function openBook() {
    capture(AnalyticsEvent.FriendReadClicked, { target: 'book' });
    router.push({ pathname: '/book/[id]', params: { id: work.id } });
  }
  function openReader() {
    capture(AnalyticsEvent.FriendReadClicked, { target: 'reader' });
    router.push({ pathname: '/u/[username]', params: { username: reader.username } });
  }

  return (
    <Pressable
      onPress={openBook}
      accessibilityRole="button"
      accessibilityLabel={`${name} ${did} ${work.title}${author ? ` by ${author}` : ''}. ${rating !== null ? `${rating} out of 5 stars. ` : ''}${when}`}
      accessibilityHint="Opens the book"
      // The card reads as one element to a screen reader, so the profile link inside it is offered as an action.
      accessibilityActions={[{ name: 'openReader', label: `Open ${name}’s profile` }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'openReader') openReader();
      }}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.card,
            { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement, borderColor: pressed ? theme.accent : theme.border },
          ]}
        >
          <BookCover title={work.title} author={author ?? ''} src={work.cover_url} color={work.cover_color} width={64} />
          <View style={styles.body}>
            <Pressable onPress={openReader} hitSlop={6} style={({ pressed: on }) => [styles.reader, on && { opacity: 0.6 }]}>
              <Avatar name={name} src={reader.avatar_url} ink={reader.theme_color} size={24} />
              <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                {name}
              </Text>
            </Pressable>
            <Text style={[styles.small, { color: theme.textSecondary }]}>{did}</Text>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.bookTitle, { color: theme.text }]} numberOfLines={2}>
              {work.title}
            </Text>
            {author ? (
              <Text style={[styles.small, { color: theme.textSecondary }]} numberOfLines={1}>
                {author}
              </Text>
            ) : null}
            <View style={styles.foot}>
              {rating !== null ? <Stars rating={rating} size={12} /> : null}
              <Text style={[styles.when, { color: theme.textSecondary }]}>{when}</Text>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A public reader to follow, and what you both read. */
function SuggestedReader({ suggestion, onFollowed }: { suggestion: ReaderSuggestion; onFollowed: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'following'>('idle');
  const { reader } = suggestion;
  const name = friendName(reader);
  const why = describeSuggestion(suggestion);

  async function followReader() {
    if (!supabase || state !== 'idle') return;
    setState('busy');
    try {
      await follow(supabase, reader.id);
      capture(AnalyticsEvent.ReaderFollowed, { requested: false, location: 'home' });
      setState('following');
      onFollowed();
    } catch {
      // Leave the button as it was; the next tap will try again.
      setState('idle');
    }
  }

  return (
    <View style={styles.suggestion}>
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          capture(AnalyticsEvent.FindReadersUsed, { target: 'suggestion' });
          router.push({ pathname: '/u/[username]', params: { username: reader.username } });
        }}
        accessibilityRole="link"
        accessibilityLabel={`${name}. ${why}`}
        accessibilityHint="Opens their profile"
        style={({ pressed }) => [styles.suggestionReader, pressed && { opacity: 0.6 }]}
      >
        <Avatar name={name} src={reader.avatar_url} ink={reader.theme_color} size={40} />
        <View style={styles.body}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[styles.when, { color: theme.textSecondary }]} numberOfLines={2}>
            {why}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={followReader}
        disabled={state !== 'idle'}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={state === 'following' ? `Following ${name}` : `Follow ${name}`}
        accessibilityState={{ disabled: state !== 'idle', busy: state === 'busy' }}
        style={({ pressed }) => [styles.follow, { backgroundColor: theme.primary, opacity: state !== 'idle' ? 0.5 : pressed ? 0.7 : 1 }]}
      >
        <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.buttonLabel, { color: theme.primaryText }]}>
          {state === 'following' ? 'Following' : 'Follow'}
        </Text>
      </Pressable>
    </View>
  );
}

/** Nobody followed yet, or nothing from them lately: follow someone with similar shelves, search for a reader, or meet some in a club if any are open. */
function FindReaders({
  followsAnyone,
  suggestions,
  hasOpenClubs,
  onFollowed,
}: {
  followsAnyone: boolean;
  suggestions: ReaderSuggestion[];
  hasOpenClubs: boolean;
  onFollowed: () => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const { title, body } = findReadersCopy(followsAnyone);
  // Reader search needs two letters.
  const ready = q.trim().replace(/^@/, '').length >= 2;

  function search() {
    if (!ready) return;
    // Or the box keeps its focus, and the keyboard is back up when they return to Home.
    Keyboard.dismiss();
    capture(AnalyticsEvent.FindReadersUsed, { target: 'search' });
    router.push({ pathname: '/search', params: { q: q.trim() } });
  }

  return (
    <View style={[styles.find, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.findTitle, { color: theme.text }]}>
        {title}
      </Text>
      <Text style={[styles.findBody, { color: theme.textSecondary }]}>{body}</Text>
      {suggestions.length ? (
        <View style={styles.suggestions}>
          <Text style={[styles.suggestionsTitle, { color: theme.textSecondary }]}>Readers with shelves like yours</Text>
          {suggestions.map((s) => (
            <SuggestedReader key={s.reader.id} suggestion={s} onFollowed={onFollowed} />
          ))}
        </View>
      ) : null}
      <TextInput
        value={q}
        onChangeText={setQ}
        onSubmitEditing={search}
        placeholder="A name or @username"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Search for a reader by name or username"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
      />
      <View style={styles.actions}>
        <Pressable
          onPress={search}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          style={({ pressed }) => [styles.button, { backgroundColor: theme.primary, opacity: !ready ? 0.5 : pressed ? 0.7 : 1 }]}
        >
          <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.buttonLabel, { color: theme.primaryText }]}>
            Find readers
          </Text>
        </Pressable>
        {hasOpenClubs ? (
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              capture(AnalyticsEvent.FindReadersUsed, { target: 'clubs' });
              router.push('/clubs');
            }}
            hitSlop={8}
            accessibilityRole="link"
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.buttonLabel, { color: theme.accent }]}>
              Meet some in a club →
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[4], borderWidth: 1, borderRadius: radii.lg, padding: spacing[4] },
  body: { flex: 1, minWidth: 0, gap: 2 },
  reader: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: spacing[2] },
  name: { flexShrink: 1, fontSize: 14, fontWeight: '700' },
  small: { fontSize: 14 },
  bookTitle: { fontFamily: DisplayFonts.regular, fontSize: 20, lineHeight: 24, marginTop: spacing[1] },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2], marginTop: spacing[1] },
  when: { fontSize: 12 },
  find: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radii.lg, padding: spacing[5], gap: spacing[3] },
  findTitle: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 30 },
  findBody: { fontSize: 15, lineHeight: 22 },
  suggestions: { gap: spacing[3], marginVertical: spacing[1] },
  suggestionsTitle: { fontSize: 14, fontWeight: '700' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  suggestionReader: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  follow: { borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  input: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[3], fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[4] },
  button: { borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  buttonLabel: { fontSize: 14, fontWeight: '700' },
});
