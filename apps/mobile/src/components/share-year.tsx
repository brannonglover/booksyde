import { yearCaption, type YearInBooks } from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { PostHogMaskView } from 'posthog-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Platform, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { notify, Pill } from '@/components/page-chrome';
import { Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture as captureEvent } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/** What iOS calls "Save Image" in the share sheet. */
const SAVE_IMAGE = 'com.apple.UIKit.activity.SaveToCameraRoll';

/** The reader's year as a picture, drawn by the website (apps/web/src/lib/year-card.tsx) so both look the same. */
async function downloadPicture(year: number): Promise<string> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) throw new Error('signed out');
  const file = await File.downloadFileAsync(
    `${webUrl}/api/year-card?year=${year}`,
    new File(Paths.cache, `my-${year}-in-books.png`),
    { headers: { Authorization: `Bearer ${token}` }, idempotent: true },
  );
  return file.uri;
}

/**
 * "Share my 2026 in books": slides up the picture, so the reader sees just what
 * they'd be posting, with a button that opens the share sheet (as on the web).
 */
export function ShareYear({ year }: { year: YearInBooks }) {
  const [open, setOpen] = useState(false);
  const [picture, setPicture] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // Made afresh each time: they may have finished or rated a book since.
  async function load() {
    setPicture(null);
    setFailed(false);
    try {
      setPicture(await downloadPicture(year.year));
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <Pill
        label={`Share my ${year.year} in books`}
        onPress={() => {
          setOpen(true);
          void load();
        }}
      />
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <Preview year={year} picture={picture} failed={failed} onRetry={load} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function Preview({
  year,
  picture,
  failed,
  onRetry,
  onClose,
}: {
  year: YearInBooks;
  picture: string | null;
  failed: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [sharing, setSharing] = useState(false);
  // As big as fits with the title and buttons around it, at the picture's 4:5.
  const width = Math.min(window.width - spacing[5] * 2, window.height * 0.54 * 0.8, 520);

  const caption = yearCaption(year);

  async function share(withCaption: boolean) {
    if (!picture) return;
    setSharing(true);
    try {
      const result = await Share.share(
        // Only iOS can share a file this way, so elsewhere it's just the words.
        Platform.OS !== 'ios' ? { message: caption } : withCaption ? { url: picture, message: caption } : { url: picture },
      );
      if (result.action === Share.sharedAction) {
        captureEvent(AnalyticsEvent.YearInBooksShared, {
          method: 'share',
          caption: withCaption,
          year: year.year,
          books: year.books,
          activity_type: result.activityType ?? null,
        });
        // Save Image closes the share sheet without a word, so say it worked.
        if (result.activityType === SAVE_IMAGE) notify('Saved to Photos');
      }
    } catch {
      notify('That didn’t work. Try again in a moment.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.preview, { paddingBottom: insets.bottom + spacing[5] }]}
      alwaysBounceVertical={false}
    >
      <View style={[styles.grabber, { backgroundColor: theme.border }]} />
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
        Your {year.year} in books
      </Text>
      <View style={[styles.picture, { width, height: width * 1.25, backgroundColor: theme.backgroundElement }]}>
        {picture ? (
          // The reader's own numbers are drawn into it, so session replay mustn't show it.
          <PostHogMaskView style={StyleSheet.absoluteFill}>
            <Image
              source={{ uri: picture }}
              // The file keeps its name when it's remade, so a remembered copy could be an old one.
              cachePolicy="none"
              style={StyleSheet.absoluteFill}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The picture: ${year.books} books, ${year.pages} pages`}
            />
          </PostHogMaskView>
        ) : failed ? (
          <Text style={[styles.status, { color: theme.textSecondary }]}>We couldn’t make your picture.</Text>
        ) : (
          <>
            <ActivityIndicator color={theme.textSecondary} />
            <Text style={[styles.status, { color: theme.textSecondary }]}>Making your picture…</Text>
          </>
        )}
      </View>
      {/* Goes out with the picture; selectable, so it can be copied for apps that only take the picture. */}
      <Text selectable style={[styles.caption, { width, color: theme.textSecondary }]}>
        {caption}
      </Text>
      <View style={[styles.actions, { width }]}>
        {failed ? (
          <Pill label="Try again" onPress={onRetry} style={styles.button} />
        ) : (
          <>
            <Pill label="Share" busy={sharing} disabled={!picture} onPress={() => share(true)} style={styles.button} />
            {/* Instagram and some others drop out of the share sheet when words come with the picture. */}
            {Platform.OS === 'ios' ? (
              <Pill label="Picture only, for Instagram" kind="quiet" disabled={!picture || sharing} onPress={() => share(false)} style={styles.button} />
            ) : null}
          </>
        )}
        <Pill label="Not now" kind="quiet" onPress={onClose} style={styles.button} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', gap: spacing[4], paddingTop: spacing[2], paddingHorizontal: spacing[5] },
  grabber: { width: 36, height: 4, borderRadius: 2 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 35 },
  picture: { borderRadius: radii.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: spacing[3] },
  status: { fontFamily: DisplayFonts.italic, fontSize: 20, textAlign: 'center', paddingHorizontal: spacing[4] },
  caption: { fontSize: 15, lineHeight: 21 },
  actions: { gap: spacing[1] },
  button: { alignSelf: 'stretch', alignItems: 'center' },
});
