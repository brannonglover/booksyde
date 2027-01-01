import { countUnreadNotices } from '@booksyde/shared';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolView } from 'expo-symbols';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { ChromeMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

/** The way to the inbox, with how many are unread; counted again whenever its screen comes back. For signed-in readers. */
export function NoticeBell() {
  const theme = useTheme();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!supabase) return;
      let live = true;
      void countUnreadNotices(supabase).then((n) => live && setUnread(n));
      return () => {
        live = false;
      };
    }, []),
  );
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={6}
      style={({ pressed }) => [styles.bell, { opacity: pressed ? 0.6 : 1 }]}
    >
      <SymbolView
        name="bell"
        tintColor={theme.text}
        size={22}
        fallback={<MaterialIcons name="notifications-none" color={theme.text} size={24} />}
      />
      {unread ? (
        <View style={[styles.count, { backgroundColor: theme.accent }]}>
          <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.countText, { color: theme.background }]}>
            {unread > 9 ? '9+' : unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: 0, right: 0, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 10, lineHeight: 12, fontWeight: '800' },
});
