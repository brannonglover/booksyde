import { radii, spacing } from '@booksyde/theme';
import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pill } from '@/components/page-chrome';
import { Text } from '@/components/text';
import { YourReview } from '@/components/your-review';
import { ChromeMaxScale, DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { closeReviewPrompt, useReviewPrompt } from '@/lib/review-prompt';

/**
 * The "How was it?" sheet, opened by promptReview() when a reader finishes a
 * book. Rendered once at the root, so it stays up when the screen underneath
 * reloads without the book.
 */
export function ReviewPrompt() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const book = useReviewPrompt();
  // While they're writing a note, only its own Save and Cancel close it, so a stray tap can't lose it.
  const [writing, setWriting] = useState(false);
  const locked = book !== null && writing;
  const close = () => {
    if (locked) return;
    closeReviewPrompt();
  };

  // The keyboard covers the home indicator, so give its space to the note.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return (
    <Modal visible={book !== null} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: theme.backgroundSelected, borderColor: theme.border, paddingBottom: (keyboard ? 0 : insets.bottom) + spacing[4] }]}
          accessibilityViewIsModal
        >
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
            <Text maxFontSizeMultiplier={ChromeMaxScale} style={[styles.label, { color: theme.textSecondary }]}>
              YOU FINISHED
            </Text>
            <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]} numberOfLines={2}>
              {book?.title}
            </Text>
            {book ? <YourReview key={book.id} workId={book.id} status="read" onReviewed={book.onReviewed} onWriting={setWriting} /> : null}
            {locked ? null : <Pill label="Done" kind="quiet" onPress={close} />}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(31,27,22,0.45)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
    maxWidth: 560,
    maxHeight: '90%',
    width: '100%',
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: spacing[3] },
  scroll: { flexGrow: 0 },
  body: { gap: spacing[3] },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  title: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 31 },
});
