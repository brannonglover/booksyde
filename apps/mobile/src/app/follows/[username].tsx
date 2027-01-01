import {
  acceptFollowRequest,
  compactCount,
  type FollowList,
  type FollowPerson,
  getFollowList,
  getFollowRequests,
  getFollowState,
  getProfileByUsername,
  removeFollower,
} from '@booksyde/shared';
import { palette, radii, spacing } from '@booksyde/theme';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Link, Text } from '@/components/text';
import { inkOnDark } from '@/constants/inks';
import { BottomTabInset, DisplayFonts, DisplayMaxScale, MaxContentWidth } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/*
 * Who follows a reader, and whom they follow. On your own followers list,
 * people asking to follow your private profile wait at the top.
 * Mirrors apps/web/src/app/u/[username]/[list].
 */

type Profile = NonNullable<Awaited<ReturnType<typeof getProfileByUsername>>>;
type Data = { profile: Profile; isOwn: boolean; canSee: boolean; people: FollowPerson[]; requests: FollowPerson[] };

const TITLES: Record<FollowList, string> = { followers: 'Followers', following: 'Following' };
const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function useFollowList(username: string, list: FollowList) {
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
      const followState = await getFollowState(client, profile.id);
      const isOwn = followState === 'self';
      const canSee = !profile.is_private || isOwn || followState === 'following';
      const [people, requests] = await Promise.all([
        canSee ? getFollowList(client, profile.id, list) : Promise.resolve([]),
        isOwn && list === 'followers' ? getFollowRequests(client) : Promise.resolve([]),
      ]);
      return { profile, isOwn, canSee, people, requests };
    })()
      .then((data) => !cancelled && setState({ data }))
      .catch(() => !cancelled && setState({ error: 'Couldn’t load this list. Try again?' }));
    return () => {
      cancelled = true;
    };
  }, [username, list, session, version]);

  return { state, reload };
}

export default function FollowListScreen() {
  const params = useLocalSearchParams<{ username: string; list?: string }>();
  const username = String(params.username).replace(/^@/, '');
  const list: FollowList = params.list === 'following' ? 'following' : 'followers';
  const theme = useTheme();
  const router = useRouter();
  const { state, reload } = useFollowList(username, list);
  const { data, error } = state;

  if (error || data === null) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: TITLES[list] }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>{error ?? 'No reader by that name.'}</Text>
      </View>
    );
  }
  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: TITLES[list] }} />
        <ActivityIndicator color={theme.highlight} />
      </View>
    );
  }

  const { profile, isOwn, canSee, people, requests } = data;
  const first = (profile.display_name || profile.username).split(' ')[0];
  const count = list === 'followers' ? profile.followers_count : profile.following_count;

  async function act(action: 'accept' | 'remove', person: FollowPerson) {
    if (!supabase) return;
    try {
      if (action === 'accept') await acceptFollowRequest(supabase, person.id);
      else await removeFollower(supabase, person.id);
      reload();
    } catch {
      Alert.alert('Couldn’t do that', 'Something went wrong. Try again?');
    }
  }

  const confirmRemove = (person: FollowPerson) =>
    Alert.alert(`Remove @${person.username}?`, 'They won’t be told, and they can follow you again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => act('remove', person) },
    ]);

  const empty =
    count > 0
      ? `The ${list} here keep their profiles private.`
      : list === 'followers'
        ? isOwn
          ? 'No followers yet. Share your bookplate and they’ll come.'
          : `Nobody follows ${first} yet.`
        : isOwn
          ? 'You aren’t following anyone yet.'
          : `${first} isn’t following anyone yet.`;

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: `@${profile.username}` }} />
      <View style={styles.content}>
        <View style={styles.tabs}>
          {(['followers', 'following'] as const).map((l) => {
            const active = l === list;
            return (
              <Pressable
                key={l}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => !active && router.setParams({ list: l })}
                style={[styles.tab, { borderColor: active ? theme.accent : theme.border }]}
              >
                <Text style={{ color: active ? theme.accent : theme.textSecondary, fontWeight: '700' }}>
                  {compactCount(l === 'followers' ? profile.followers_count : profile.following_count)} {TITLES[l].toLowerCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {requests.length > 0 ? (
          <>
            <Text style={[styles.kicker, { color: theme.accent }]}>
              {requests.length === 1 ? '1 REQUEST TO FOLLOW YOU' : `${requests.length} REQUESTS TO FOLLOW YOU`}
            </Text>
            {requests.map((p) => (
              <PersonRow key={p.id} person={p} sinceLabel="Asked">
                <View style={{ flexDirection: 'row', gap: spacing[2] }}>
                  <Pressable onPress={() => act('accept', p)} style={[styles.smallButton, { backgroundColor: theme.primary }]}>
                    <Text style={{ color: theme.primaryText, fontWeight: '700', fontSize: 13 }}>Accept</Text>
                  </Pressable>
                  <Pressable onPress={() => act('remove', p)} style={[styles.smallButton, { borderWidth: 1, borderColor: theme.border }]}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>Decline</Text>
                  </Pressable>
                </View>
              </PersonRow>
            ))}
            {canSee && people.length > 0 ? <Text style={[styles.kicker, { color: theme.accent }]}>{TITLES[list].toUpperCase()}</Text> : null}
          </>
        ) : null}

        {!canSee ? (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            <Text style={{ fontSize: 40 }}>🔒</Text>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>A private profile</Text>
            <Text style={{ color: theme.textSecondary, textAlign: 'center', lineHeight: 21 }}>
              {first} keeps their {list} to friends. Once they accept your follow, you’ll see who’s here.
            </Text>
          </View>
        ) : people.length === 0 ? (
          <View style={[styles.emptyBox, { borderColor: theme.border }]}>
            <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>{empty}</Text>
          </View>
        ) : (
          <>
            {people.map((p) => (
              <PersonRow key={p.id} person={p} sinceLabel={list === 'followers' ? 'Following since' : 'Followed'}>
                {isOwn && list === 'followers' ? (
                  <Pressable onPress={() => confirmRemove(p)} hitSlop={8} style={styles.smallButton}>
                    <Text style={{ color: theme.textSecondary, fontWeight: '700', fontSize: 13 }}>Remove</Text>
                  </Pressable>
                ) : null}
              </PersonRow>
            ))}
            {people.length < count ? (
              <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 12 }}>
                Some {list} keep their profiles private, so they aren’t listed.
              </Text>
            ) : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function PersonRow({ person, sinceLabel, children }: { person: FollowPerson; sinceLabel: string; children?: React.ReactNode }) {
  const dark = useColorScheme() === 'dark';
  const theme = useTheme();
  const ink = person.theme_color ?? palette.green;
  const name = person.display_name || person.username;
  return (
    <View style={[styles.plate, { borderColor: dark ? inkOnDark(ink) : ink, backgroundColor: dark ? '#5E4C3B' : '#FBF5E8' }]}>
      <Link href={{ pathname: '/u/[username]', params: { username: person.username } }} push asChild>
        <Pressable style={styles.person}>
          <Avatar name={name} src={person.avatar_url} ink={ink} size={42} style={styles.badge} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[styles.name, { color: dark ? palette.paper : palette.ink }]}>{name}</Text>
            <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12 }}>
              @{person.username}
              {person.is_private ? ' · 🔒' : ''} · {sinceLabel} {dateFormat.format(new Date(person.since))}
            </Text>
          </View>
        </Pressable>
      </Link>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[2], padding: spacing[6] },
  scroll: { paddingBottom: BottomTabInset + spacing[8] },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: spacing[4], gap: spacing[3] },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: spacing[2], marginBottom: spacing[2] },
  tab: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 3, marginTop: spacing[2] },
  plate: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], borderWidth: 3, borderRadius: 3, padding: spacing[3] },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  badge: { borderWidth: 2, borderColor: palette.gilt },
  name: { fontFamily: DisplayFonts.regular, fontSize: 19 },
  smallButton: { borderRadius: radii.pill, paddingHorizontal: spacing[3], paddingVertical: 6 },
  card: { borderWidth: 1, borderRadius: radii.xl, padding: spacing[5], gap: spacing[2], alignItems: 'center' },
  cardTitle: { fontFamily: DisplayFonts.regular, fontSize: 30 },
  emptyBox: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radii.lg, padding: spacing[5] },
});
