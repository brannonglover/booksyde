import { type BlockedReader, getBlockedReaders, unblockReader } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Loading, notify } from '@/components/page-chrome';
import { Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/**
 * Everyone you've blocked, and the way to unblock them. Mirrors
 * apps/web/src/app/settings/blocked.
 */

const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export default function BlockedReadersScreen() {
  const theme = useTheme();
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const { data, error, reload } = useAsync<BlockedReader[]>(supabase && userId ? () => getBlockedReaders(supabase!) : null, [userId]);

  if (!sessionLoading && !userId) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>Sign in to see who you’ve blocked.</Text>
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>Couldn’t load your blocked readers.</Text>
      </View>
    );
  }
  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Loading />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 23 }}>
        You don’t see their posts, reviews or shelves, and neither of you can follow the other. They aren’t told.
      </Text>
      {data.length === 0 ? (
        <View style={[styles.empty, { borderColor: theme.border }]}>
          <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>You haven’t blocked anyone.</Text>
        </View>
      ) : (
        <View style={[styles.list, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          {data.map((reader, i) => (
            <BlockedRow key={reader.id} reader={reader} first={i === 0} onUnblocked={reload} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function BlockedRow({ reader, first, onUnblocked }: { reader: BlockedReader; first: boolean; onUnblocked: () => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const name = reader.display_name || reader.username;

  async function unblock() {
    if (!supabase) return;
    setBusy(true);
    try {
      await unblockReader(supabase, reader.id);
      onUnblocked();
    } catch {
      notify('We couldn’t unblock that reader. Please try again.');
      setBusy(false);
    }
  }

  return (
    <View style={[styles.row, !first && { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <Avatar name={name} src={null} ink={reader.theme_color} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>
          {name}
        </Text>
        <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 13 }}>
          @{reader.username} · blocked {dateFormat.format(new Date(reader.blockedAt))}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Unblock @${reader.username}`}
        onPress={unblock}
        disabled={busy}
        style={({ pressed }) => [styles.button, { borderColor: theme.border, opacity: busy ? 0.6 : pressed ? 0.7 : 1 }]}
      >
        {busy ? <ActivityIndicator color={theme.text} /> : <Text style={{ color: theme.text, fontWeight: '700' }}>Unblock</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing[5], gap: spacing[5], paddingBottom: spacing[8] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34, textAlign: 'center' },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radii.lg, padding: spacing[5] },
  list: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  button: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[2], minWidth: 96, alignItems: 'center' },
});
