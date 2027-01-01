import { getClubInvitePreview, joinClubWithInvite } from '@booksyde/shared';
import { mixHex, spacing } from '@booksyde/theme';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Loading, Ornament, Pill } from '@/components/page-chrome';
import { Text } from '@/components/text';
import { DEFAULT_INK } from '@/constants/inks';
import { DisplayFonts, DisplayMaxScale, MaxContentWidth } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture as captureEvent } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/**
 * Where a club's invite link opens in the app (booksyde://clubs/invite/<token>,
 * from the "Open this invite there" link on the website's invite page). Names
 * the club, asks the reader to sign in if they haven't, and joins them.
 * Mirrors apps/web/src/app/clubs/invite/[token].
 */
export default function ClubInviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { session, loading: sessionLoading } = useSession();
  const signedIn = !!session;
  const { data: club, error } = useAsync(
    supabase && !sessionLoading ? () => getClubInvitePreview(supabase!, String(token)) : null,
    [String(token), session?.user.id ?? null, sessionLoading],
  );
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  if (club?.isMember) return <Redirect href={{ pathname: '/clubs/[slug]', params: { slug: club.slug } }} />;

  if (!supabase || error || club === null) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
          This invite doesn’t work
        </Text>
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>
          {club === null
            ? 'The link may have been reset, or the club may have closed. Ask whoever sent it for a new one.'
            : 'Couldn’t load this invite. Try again in a moment.'}
        </Text>
      </View>
    );
  }
  if (!club) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Loading />
      </View>
    );
  }

  const ink = club.cover_color ?? DEFAULT_INK;

  async function join() {
    setFailed(null);
    setBusy(true);
    try {
      const slug = await joinClubWithInvite(supabase!, String(token));
      if (!slug) {
        setFailed('This invite link doesn’t work anymore. Ask for a new one.');
        return;
      }
      captureEvent(AnalyticsEvent.ClubJoinedFromInvite, { slug });
      router.replace({ pathname: '/clubs/[slug]', params: { slug } });
    } catch {
      setFailed('We couldn’t add you to the club. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.hero, { backgroundColor: mixHex(theme.background, ink, 0.14) }]}
    >
      <View style={styles.inner}>
        <Text style={[styles.kicker, { color: mixHex(ink, theme.text, 0.3) }]}>
          {club.is_private ? '🔒 YOU’RE INVITED TO A PRIVATE CLUB' : 'YOU’RE INVITED TO A BOOK CLUB'}
        </Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.clubName, { color: theme.text }]}>
          {club.name}
        </Text>
        <Ornament center />
        {club.description ? <Text style={[styles.description, { color: theme.textSecondary }]}>{club.description}</Text> : null}
        <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
          {club.memberCount} {club.memberCount === 1 ? 'reader' : 'readers'} so far
        </Text>
        {signedIn ? (
          <Pill label="Join the club" busy={busy} onPress={join} />
        ) : (
          <>
            {/* Sign-in closes back to this screen, which then offers to join. */}
            <Pill label="Sign in to join" onPress={() => router.push('/sign-in')} />
            <Pill label="New here? Join Booksyde" kind="quiet" small onPress={() => router.push('/sign-up')} />
          </>
        )}
        {failed ? <Text style={{ color: theme.accent, textAlign: 'center' }}>{failed}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6], gap: spacing[3] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  hero: { flexGrow: 1, paddingHorizontal: spacing[4], paddingTop: spacing[8], paddingBottom: spacing[8] },
  inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', alignItems: 'center', gap: spacing[4] },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  clubName: { fontFamily: DisplayFonts.regular, fontSize: 48, lineHeight: 56, textAlign: 'center' },
  description: { fontSize: 17, lineHeight: 25, textAlign: 'center' },
});
