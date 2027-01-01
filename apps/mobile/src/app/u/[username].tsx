import {
  ARRANGEABLE_SHELVES,
  arrangeShelf,
  countFollowRequests,
  follow,
  type FollowState,
  getFollowState,
  getMyAuthors,
  getProfileByUsername,
  getProfileShelves,
  getProfileStats,
  getSafetyState,
  getUserReviews,
  moveOnShelf,
  type ProfileStats,
  removeFromShelves,
  type SafetyState,
  setReadingStatus,
  type ShelfMove,
  unblockReader,
  unfollow,
} from '@booksyde/shared';
import type { ReadingStatus } from '@booksyde/types';
import { genreColor, palette, radii, spacing } from '@booksyde/theme';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppearancePicker } from '@/components/appearance-picker';
import { Avatar } from '@/components/avatar';
import { BookCover } from '@/components/book-cover';
import { SafetyButton, useSafetySheet } from '@/components/safety-sheet';
import { ShelfStatusSheet } from '@/components/shelf-status-sheet';
import { Stars } from '@/components/stars';
import { Link, Text } from '@/components/text';
import { inkOnDark } from '@/constants/inks';
import { BottomTabInset, DisplayFonts, MaxContentWidth, DisplayMaxScale } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useQuickShelf } from '@/hooks/use-quick-shelf';
import { useTheme } from '@/hooks/use-theme';
import { captureShelving } from '@/lib/analytics';
import { promptReview } from '@/lib/review-prompt';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * A reader's profile card, then
 * their reading palette, shelves and notes. Mirrors apps/web/src/app/u/[username].
 */

type Profile = NonNullable<Awaited<ReturnType<typeof getProfileByUsername>>>;
type Shelves = Awaited<ReturnType<typeof getProfileShelves>>;
type Reviews = Awaited<ReturnType<typeof getUserReviews>>;
type Data = { profile: Profile; followState: FollowState; stats: ProfileStats; safety: SafetyState; shelves: Shelves | null; reviews: Reviews; requests: number };

const monthYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function useProfile(username: string) {
  const { session } = useSession();
  const [state, setState] = useState<{ data?: Data | null; error?: string }>({});
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let cancelled = false;
    (async () => {
      const profile = await getProfileByUsername(client, username);
      if (!profile) return null;
      const [followState, stats, safety] = await Promise.all([
        getFollowState(client, profile.id),
        getProfileStats(client, profile.id),
        getSafetyState(client, profile.id),
      ]);
      const canSee = !safety.blocked && (!profile.is_private || followState === 'self' || followState === 'following');
      const [shelves, reviews, requests] = await Promise.all([
        canSee ? getProfileShelves(client, profile.id) : null,
        canSee ? getUserReviews(client, profile.id, 6) : ([] as Reviews),
        followState === 'self' ? countFollowRequests(client) : 0,
      ]);
      return { profile, followState, stats, safety, shelves, reviews, requests };
    })()
      .then((data) => !cancelled && setState({ data }))
      .catch(() => !cancelled && setState({ error: 'Couldn’t load this profile. Is Supabase running?' }));
    return () => {
      cancelled = true;
    };
    // Reload when the reader signs in or out, or after following.
  }, [username, session, version]);

  if (!supabase) return { state: { error: 'Supabase isn’t configured. Copy .env.example to .env.local.' }, reload };
  return { state, reload };
}

export default function ProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const theme = useTheme();
  const { state, reload } = useProfile(String(username).replace(/^@/, ''));
  const { data, error } = state;

  if (error || data === null) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.chapterTitle, { color: theme.text, textAlign: 'center' }]}>
          {data === null ? 'No reader by that name.' : 'Something went wrong.'}
        </Text>
        {error ? <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>{error}</Text> : null}
      </View>
    );
  }
  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.highlight} />
      </View>
    );
  }
  return <ProfileDetail data={data} onChange={reload} />;
}

function ProfileDetail({ data, onChange }: { data: Data; onChange: () => void }) {
  const theme = useTheme();
  const { profile, followState, stats, safety, shelves, requests } = data;
  // Someone you've blocked shows only their name, and the way to unblock them.
  const canSee = !safety.blocked && (!profile.is_private || followState === 'self' || followState === 'following');
  const ink = profile.theme_color ?? palette.green;
  const name = profile.display_name || profile.username;
  const first = name.split(' ')[0];
  const isOwn = followState === 'self';
  const author = { id: profile.id, username: profile.username };
  // Notes you've just reported go at once; blocking or reporting the profile reloads it.
  const [hiddenNotes, setHiddenNotes] = useState<Set<string>>(new Set());
  const safetySheet = useSafetySheet({
    onReported: (t) => (t.type === 'profile' ? onChange() : setHiddenNotes((h) => new Set(h).add(t.id))),
    onBlocked: onChange,
  });
  const reviews = data.reviews.filter((r) => !hiddenNotes.has(r.id));
  const canSafety = followState !== 'self' && followState !== 'signed-out';
  const [moving, setMoving] = useState<{ id: string; title: string; status: ReadingStatus; index: number } | null>(null);
  const quick = useQuickShelf();
  // Orders the reader has just made, shown straight away while they save.
  const [arranging, setArranging] = useState<Partial<Record<ReadingStatus, ShelfWork[]>>>({});
  const [seenShelves, setSeenShelves] = useState(shelves);
  if (seenShelves !== shelves) {
    setSeenShelves(shelves);
    setArranging({});
  }
  const shelfBooks = (status: ReadingStatus) => arranging[status] ?? shelves?.books[status] ?? [];

  async function saveOrder(status: ReadingStatus, books: ShelfWork[] | null) {
    if (!supabase) return;
    if (books) setArranging((a) => ({ ...a, [status]: books }));
    try {
      await arrangeShelf(supabase, status, books ? books.map((b) => b.id) : null);
    } catch {
      setArranging((a) => ({ ...a, [status]: undefined }));
      Alert.alert('Couldn’t save that order', 'Something went wrong. Try again?');
    }
    onChange();
  }

  function moveAlong(how: ShelfMove) {
    const book = moving;
    setMoving(null);
    if (!book) return;
    void saveOrder(book.status, moveOnShelf(shelfBooks(book.status), book.index, how));
  }

  async function moveTo(next: ReadingStatus | null) {
    const book = moving;
    setMoving(null);
    if (!book || !supabase || next === book.status) return;
    try {
      if (next) await setReadingStatus(supabase, book.id, next);
      else await removeFromShelves(supabase, book.id);
      captureShelving(book.id, next, book.status);
      if (next === 'read') promptReview(book, onChange);
      onChange();
    } catch {
      Alert.alert('Couldn’t move that book', 'Something went wrong. Try again?');
    }
  }

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: `@${profile.username}` }} />
      <View style={styles.content}>
        <Bookplate
          profile={profile}
          name={name}
          ink={ink}
          stats={canSee ? stats : null}
          followState={followState}
          requests={requests}
          safety={safety}
          onSafety={canSafety ? () => safetySheet.open({ type: 'profile', id: profile.id, author }) : undefined}
          onChange={onChange}
        />

        {safety.blocked ? (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, alignItems: 'center' }]}>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text, textAlign: 'center' }]}>
              You’ve blocked @{profile.username}
            </Text>
            <Text style={{ color: theme.textSecondary, textAlign: 'center', lineHeight: 21 }}>
              You won’t see their posts, notes or shelves, and neither of you can follow the other. Unblock them to see their things again.
            </Text>
          </View>
        ) : !canSee ? (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, alignItems: 'center' }]}>
            <Text style={{ fontSize: 40 }}>🔒</Text>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>A private profile</Text>
            <Text style={{ color: theme.textSecondary, textAlign: 'center', lineHeight: 21 }}>
              {followState === 'pending'
                ? `Your request is with ${first}. Once they say yes, you’ll see their shelves and notes here.`
                : `${first} keeps their shelves to friends. Ask to follow, and once they say yes you’ll see what they’re reading.`}
            </Text>
          </View>
        ) : (
          <>
            {stats.moods.length > 0 ? <ReadingPalette first={first} stats={stats} /> : null}
            <ChapterHeading kicker="THE BOOKCASE" title="On their shelves" />
            {(
              [
                ['reading', 'Reading now', 'Nothing on the nightstand right now.'],
                ['want_to_read', 'Want to read', 'No books waiting in the wings yet.'],
                ['read', 'Read', 'No finished books yet.'],
              ] as const
            ).map(([key, title, empty]) => (
              <ShelfRow
                key={key}
                title={title}
                empty={empty}
                books={shelfBooks(key)}
                // On someone else's shelf, the sheet files the book on the viewer's own shelves.
                onLongPress={isOwn ? (w, index) => setMoving({ id: w.id, title: w.title, status: key, index }) : (w) => quick.open(w)}
                hint={isOwn ? 'Press and hold to move it to another shelf' : 'Press and hold to put it on a shelf'}
                onReset={isOwn && shelves?.arranged[key] ? () => saveOrder(key, null) : undefined}
              />
            ))}
            {isOwn ? (
              <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 13 }}>
                Press and hold a book to move it to another shelf, or along Reading now and Want to read to put them in your order.
              </Text>
            ) : null}

            <ChapterHeading kicker="IN THE MARGINS" title={`${first}’s notes`} />
            {reviews.length === 0 ? (
              <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>No notes in the margins yet.</Text>
            ) : (
              reviews.map((r, i) => (
                <NoteCard
                  key={r.id}
                  review={r}
                  tilt={i % 2 ? '0.6deg' : '-0.6deg'}
                  onSafety={canSafety ? () => safetySheet.open({ type: 'review', id: r.id, author }) : undefined}
                />
              ))
            )}
          </>
        )}
      </View>
      <ShelfStatusSheet
        book={moving}
        arrange={moving && ARRANGEABLE_SHELVES.includes(moving.status) ? { index: moving.index, count: shelfBooks(moving.status).length } : undefined}
        onChoose={moveTo}
        onArrange={moveAlong}
        onClose={() => setMoving(null)}
      />
      {quick.sheet}
      {safetySheet.sheet}
    </ScrollView>
  );
}

function Bookplate({
  profile,
  name,
  ink,
  stats,
  followState,
  requests,
  safety,
  onSafety,
  onChange,
}: {
  profile: Profile;
  name: string;
  ink: string;
  stats: ProfileStats | null;
  followState: FollowState;
  /** Follow requests waiting on you, on your own bookplate. */
  requests: number;
  safety: SafetyState;
  /** Report or block this reader (signed in, someone else's profile). */
  onSafety?: () => void;
  onChange: () => void;
}) {
  const dark = useColorScheme() === 'dark';
  const theme = useTheme();
  // What you've reported or blocked stays out of sight: no photo, no bio.
  const withheld = safety.blocked || safety.reported;
  const text = dark ? palette.paper : palette.ink;
  const facts: [number, string, ('followers' | 'following')?][] = [
    [profile.followers_count, profile.followers_count === 1 ? 'FOLLOWER' : 'FOLLOWERS', 'followers'],
    [profile.following_count, 'FOLLOWING', 'following'],
    ...(stats ? ([[stats.read, stats.read === 1 ? 'BOOK READ' : 'BOOKS READ'], [stats.pages, 'PAGES']] as [number, string][]) : []),
  ];
  return (
    <View style={[styles.plateOuter, { backgroundColor: dark ? '#5E4C3B' : '#FBF5E8' }]}>
      <View style={[styles.plateInner, { borderColor: dark ? inkOnDark(ink) : ink }]}>
        <Text style={[styles.plateLabel, { color: dark ? inkOnDark(ink) : ink }]}>READER</Text>
        <Avatar name={name} src={withheld ? null : profile.avatar_url} ink={ink} size={72} style={styles.monogram} />
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.name, { color: text }]}>{name}</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
          @{profile.username}
          {profile.is_private ? ' · 🔒 Private' : ''}
        </Text>
        {profile.bio && !withheld ? <Text style={[styles.bio, { color: text }]}>{profile.bio}</Text> : null}
        {safety.reported && !safety.blocked ? (
          <Text style={{ color: theme.textSecondary, fontSize: 13, textAlign: 'center' }}>
            You reported this profile, so we’ve hidden their photo and bio. We’ll take a look.
          </Text>
        ) : null}
        <Text style={[styles.since, { color: theme.textSecondary }]}>
          A MEMBER SINCE {monthYear.format(new Date(profile.created_at)).toUpperCase()}
        </Text>
        <View style={[styles.facts, { borderColor: theme.border }]}>
          {facts.map(([value, label, list]) => {
            const fact = (
              <Text style={{ color: text }}>
                <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.factValue}>{value}</Text> <Text style={[styles.factLabel, { color: theme.textSecondary }]}>{label}</Text>
              </Text>
            );
            return list ? (
              <Link key={label} href={{ pathname: '/follows/[username]', params: { username: profile.username, list } }} push asChild>
                <Pressable accessibilityRole="link" accessibilityHint={`Shows who’s in ${profile.username}’s ${list}`} hitSlop={6}>
                  {fact}
                </Pressable>
              </Link>
            ) : (
              <View key={label}>{fact}</View>
            );
          })}
        </View>
        {requests > 0 ? (
          <Link href={{ pathname: '/follows/[username]', params: { username: profile.username, list: 'followers' } }} push asChild>
            <Pressable style={[styles.requestsPill, { backgroundColor: theme.backgroundElement }]}>
              <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 13 }}>
                {requests === 1 ? '1 person wants to follow you' : `${requests} people want to follow you`} →
              </Text>
            </Pressable>
          </Link>
        ) : null}
        {followState === 'self' ? (
          <>
            <Link href="/settings/profile" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Edit your bookplate</Text>
              </Pressable>
            </Link>
            <Link href="/notifications" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Notifications</Text>
              </Pressable>
            </Link>
            <Link href="/settings/email" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Notification settings</Text>
              </Pressable>
            </Link>
            <Link href="/settings/import" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Bring your books from Goodreads</Text>
              </Pressable>
            </Link>
            <Link href="/following" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Authors you follow</Text>
              </Pressable>
            </Link>
            <AuthorStudioLink color={text} />
            <Link href="/settings/blocked" asChild>
              <Pressable style={StyleSheet.flatten([styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }])}>
                <Text style={{ color: text, fontWeight: '700' }}>Blocked readers</Text>
              </Pressable>
            </Link>
            {/* Your settings live with your profile; signed-out readers have the picker at the foot of Home. */}
            <View style={styles.appearance}>
              <Text style={[styles.appearanceLabel, { color: theme.textSecondary }]}>APPEARANCE</Text>
              <AppearancePicker center />
            </View>
          </>
        ) : safety.blocked ? (
          <UnblockButton userId={profile.id} username={profile.username} onChange={onChange} />
        ) : (
          <>
            <FollowButton userId={profile.id} state={followState} isPrivate={profile.is_private} onChange={onChange} />
            {onSafety ? (
              <Pressable accessibilityRole="button" onPress={onSafety} hitSlop={8} style={{ marginTop: spacing[3] }}>
                <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '700' }}>Report or block</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

function FollowButton({ userId, state, isPrivate, onChange }: { userId: string; state: FollowState; isPrivate: boolean; onChange: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const onPress = async () => {
    if (!supabase) return;
    if (state === 'signed-out') return router.push('/sign-in');
    setBusy(true);
    try {
      if (state === 'none') await follow(supabase, userId);
      else await unfollow(supabase, userId);
      onChange();
    } catch {
      // Leave it as it was; the next tap will try again.
    } finally {
      setBusy(false);
    }
  };
  const active = state === 'pending' || state === 'following';
  const label =
    state === 'signed-out'
      ? isPrivate
        ? 'Sign in to request a look'
        : 'Sign in to follow'
      : state === 'pending'
        ? 'Requested · tap to cancel'
        : state === 'following'
          ? 'Following · tap to unfollow'
          : isPrivate
            ? 'Request to follow'
            : 'Follow';
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [
        styles.followButton,
        active
          ? { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1 }
          : { backgroundColor: theme.primary },
        { opacity: busy ? 0.6 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={{ color: active ? theme.text : theme.primaryText, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function UnblockButton({ userId, username, onChange }: { userId: string; username: string; onChange: () => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const onPress = async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      await unblockReader(supabase, userId);
      onChange();
    } catch {
      Alert.alert('Couldn’t unblock that reader', 'Something went wrong. Try again?');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityLabel={`Unblock @${username}`}
      style={({ pressed }) => [
        styles.followButton,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1, opacity: busy ? 0.6 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={{ color: theme.text, fontWeight: '700' }}>{busy ? 'Unblocking…' : 'Unblock'}</Text>
    </Pressable>
  );
}

function ChapterHeading({ kicker, title }: { kicker: string; title: string }) {
  const theme = useTheme();
  return (
    <View style={styles.chapter}>
      <Text style={[styles.kicker, { color: theme.accent }]}>{kicker}</Text>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.chapterTitle, { color: theme.text }]}>{title}</Text>
      <Text style={{ color: theme.highlight }}>❦</Text>
    </View>
  );
}

function ReadingPalette({ first, stats }: { first: string; stats: ProfileStats }) {
  const theme = useTheme();
  const total = stats.moods.reduce((sum, m) => sum + m.weight, 0) || 1;
  const top = stats.moods.slice(0, 2).map((m) => m.name.toLowerCase());
  const genres = stats.genres.slice(0, 2).map((g) => g.name.toLowerCase());
  return (
    <>
      <ChapterHeading kicker="READING PALETTE" title="What they reach for" />
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.paletteText, { color: theme.text }]}>
        {first} reads mostly <Text style={{ color: theme.accent }}>{top.join(' and ')}</Text> books
        {genres.length ? (
          <>
            , with a soft spot for <Text style={{ color: theme.accent }}>{genres.join(' and ')}</Text>
          </>
        ) : null}
        .
      </Text>
      <View style={[styles.paletteBar, { borderColor: theme.border }]}>
        {stats.moods.map((m) => (
          <View key={m.slug} style={{ width: `${(m.weight / total) * 100}%`, backgroundColor: genreColor(m.slug).dot }} />
        ))}
      </View>
      <View style={styles.legend}>
        {stats.moods.map((m) => (
          <View key={m.slug} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: genreColor(m.slug).dot }]} />
            <Text style={{ color: theme.text, fontSize: 13 }}>{m.name}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

type ShelfWork = NonNullable<Shelves>['books']['read'][number];

function ShelfRow({
  title,
  empty,
  books,
  onLongPress,
  hint,
  onReset,
}: {
  title: string;
  empty: string;
  books: ShelfWork[];
  onLongPress?: (book: ShelfWork, index: number) => void;
  hint?: string;
  /** Shown when the reader has arranged this shelf: put it back by date added. */
  onReset?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing[3] }}>
      <View style={styles.shelfHeader}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.shelfTitle, { color: theme.text }]}>
          {title} <Text style={{ fontFamily: undefined, fontSize: 14, color: theme.textSecondary }}>{books.length}</Text>
        </Text>
        {onReset ? (
          <Pressable accessibilityRole="button" onPress={onReset} hitSlop={8}>
            <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 14 }}>Back to date added</Text>
          </Pressable>
        ) : null}
      </View>
      {books.length === 0 ? (
        <View style={[styles.emptyShelf, { borderColor: theme.border }]}>
          <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>{empty}</Text>
        </View>
      ) : (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelfBooks}>
            {books.map((w, index) => (
              <Link key={w.id} href={{ pathname: '/book/[id]', params: { id: w.id } }} push asChild>
                <Pressable
                  onLongPress={onLongPress ? () => onLongPress(w, index) : undefined}
                  delayLongPress={400}
                  accessibilityHint={onLongPress ? hint : undefined}
                  style={({ pressed }) => pressed && onLongPress ? { opacity: 0.7, transform: [{ scale: 0.97 }] } : null}
                >
                  <BookCover title={w.title} author="" src={w.cover_url} color={w.cover_color} width={88} />
                </Pressable>
              </Link>
            ))}
          </ScrollView>
          <View style={styles.shelfBoard} />
        </View>
      )}
    </View>
  );
}

function NoteCard({ review, tilt, onSafety }: { review: Reviews[number]; tilt: string; onSafety?: () => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [revealed, setRevealed] = useState(!review.has_spoilers);
  const ink = dark ? theme.text : palette.ink;
  return (
    <View style={[styles.noteCard, { backgroundColor: dark ? theme.backgroundSelected : '#FFFDF6', transform: [{ rotate: tilt }] }]}>
      {review.works ? (
        <Link href={{ pathname: '/book/[id]', params: { id: review.works.id } }} push asChild>
          <Pressable style={styles.noteHeader}>
            <BookCover title={review.works.title} author="" src={review.works.cover_url} color={review.works.cover_color} width={36} />
            <Text numberOfLines={1} style={[styles.noteTitle, { color: ink }]}>
              {review.works.title}
            </Text>
            {review.rating ? <Stars rating={Number(review.rating)} size={12} /> : null}
          </Pressable>
        </Link>
      ) : null}
      {revealed ? (
        <Text style={{ color: ink, fontSize: 15, lineHeight: 26 }}>{review.body}</Text>
      ) : (
        <Pressable onPress={() => setRevealed(true)} style={[styles.spoiler, { borderColor: dark ? theme.border : '#DCD1BE' }]}>
          <Text style={{ color: ink, fontWeight: '600' }}>Contains spoilers · Show anyway</Text>
        </Pressable>
      )}
      {onSafety ? (
        <View style={styles.noteSafety}>
          <SafetyButton label="Report or block" onPress={onSafety} />
        </View>
      ) : null}
    </View>
  );
}

/** For readers who are verified authors. Author Studio is on the website, so this leaves the app. */
function AuthorStudioLink({ color }: { color: string }) {
  const theme = useTheme();
  const client = supabase;
  const { data: authors } = useAsync(client ? () => getMyAuthors(client) : null, []);
  if (!authors?.length) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the Booksyde website"
      onPress={() => Linking.openURL(`${webUrl}/studio`).catch(() => {})}
      style={[styles.outlineButton, { borderColor: theme.border, marginTop: spacing[2] }]}
    >
      <Text style={{ color, fontWeight: '700' }}>Author Studio ↗</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[2], padding: spacing[6] },
  scroll: { paddingBottom: BottomTabInset + spacing[8] },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[4], gap: spacing[5] },
  plateOuter: {
    borderRadius: 3,
    padding: 6,
    marginTop: spacing[3],
    shadowColor: '#1F1B16',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  plateInner: { borderWidth: 3, borderRadius: 2, alignItems: 'center', gap: spacing[2], paddingHorizontal: spacing[4], paddingVertical: spacing[5] },
  plateLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 5 },
  monogram: { borderWidth: 3, borderColor: palette.gilt, marginTop: spacing[2] },
  name: { fontFamily: DisplayFonts.regular, fontSize: 40, lineHeight: 44, textAlign: 'center' },
  bio: { fontFamily: DisplayFonts.italic, fontSize: 19, lineHeight: 24, textAlign: 'center', marginTop: spacing[1] },
  since: { fontSize: 10, fontWeight: '700', letterSpacing: 2, marginTop: spacing[1] },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing[4], borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: spacing[2], marginTop: spacing[2], alignSelf: 'stretch' },
  factValue: { fontFamily: DisplayFonts.regular, fontSize: 22 },
  factLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  requestsPill: { borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[1], marginTop: spacing[1] },
  followButton: { alignSelf: 'stretch', alignItems: 'center', borderRadius: radii.pill, paddingVertical: spacing[3], marginTop: spacing[3] },
  appearance: { alignItems: 'center', gap: spacing[2], marginTop: spacing[4] },
  appearanceLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  outlineButton: { alignSelf: 'stretch', alignItems: 'center', borderRadius: radii.pill, borderWidth: 1, paddingVertical: spacing[3], marginTop: spacing[3] },
  card: { borderWidth: 1, borderRadius: radii.xl, padding: spacing[5], gap: spacing[2] },
  cardTitle: { fontFamily: DisplayFonts.regular, fontSize: 30 },
  chapter: { alignItems: 'center', gap: spacing[1], marginTop: spacing[6] },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 3 },
  chapterTitle: { fontFamily: DisplayFonts.regular, fontSize: 38, lineHeight: 42, textAlign: 'center' },
  paletteText: { fontFamily: DisplayFonts.italic, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  paletteBar: { flexDirection: 'row', height: 16, borderRadius: 8, overflow: 'hidden', borderWidth: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing[3] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  shelfTitle: { fontFamily: DisplayFonts.regular, fontSize: 26 },
  shelfHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing[3] },
  emptyShelf: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radii.lg, padding: spacing[4] },
  shelfBooks: { gap: spacing[3], paddingHorizontal: spacing[2], alignItems: 'flex-end' },
  shelfBoard: { height: 10, borderRadius: 2, backgroundColor: '#8A6A4A' },
  noteCard: { borderRadius: 3, padding: spacing[4], gap: spacing[3], shadowColor: '#1F1B16', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingBottom: spacing[3], borderBottomWidth: 2, borderBottomColor: 'rgba(139,58,43,0.45)' },
  noteTitle: { flex: 1, fontFamily: DisplayFonts.regular, fontSize: 20 },
  spoiler: { alignItems: 'center', borderWidth: 1, borderRadius: radii.md, paddingVertical: spacing[4] },
  noteSafety: { alignSelf: 'flex-end', marginTop: -spacing[2] },
});
