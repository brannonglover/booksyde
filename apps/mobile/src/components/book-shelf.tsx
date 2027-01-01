import {
  getMyReadingStatus,
  READING_STATUS_LABELS,
  removeFromShelves,
  setReadingStatus,
} from '@booksyde/shared';
import type { ReadingStatus } from '@booksyde/types';
import { radii, spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type AuthorLink, BuyLink } from '@/components/buy-link';
import { ReminderButton } from '@/components/reminder-button';
import { ShelfStatusSheet } from '@/components/shelf-status-sheet';
import { Text } from '@/components/text';
import { YourReview } from '@/components/your-review';
import { useTheme } from '@/hooks/use-theme';
import { captureShelving } from '@/lib/analytics';
import { setGuestStatus, useGuestShelf } from '@/lib/guest-shelf';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/**
 * A book page's shelf button and, once the reader has finished the book (or
 * put it down), their rating and note. Tapping the button puts the book on
 * Want to read; once it's on a shelf, tapping again opens the shelf sheet to
 * move it (to Reading, Read…). `onReviewed` runs after a rating or note is
 * saved or removed, so the page can show the new average and margins.
 * Readers who haven't joined can shelve books too: they wait on this phone
 * (lib/guest-shelf.ts) until they join.
 */
export function BookShelf({
  workId,
  title,
  author,
  bookshopIsbn,
  coming,
  fromAuthors,
  onReviewed,
}: {
  workId: string;
  title: string;
  author?: string;
  bookshopIsbn: string | null;
  /** It isn't out yet. */
  coming: boolean;
  fromAuthors: AuthorLink[];
  onReviewed?: () => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { session, loading } = useSession();
  const [status, setStatus] = useState<ReadingStatus | null>(null);
  const [sheet, setSheet] = useState(false);
  const [failed, setFailed] = useState(false);
  // Kept up to date, so the quick menu on this page's covers changes the button too.
  const saved = useGuestShelf();
  const guest = !loading && !session;

  // Show what's already on the reader's shelves once we know who they are.
  useEffect(() => {
    if (!supabase || !session) return;
    let cancelled = false;
    getMyReadingStatus(supabase, workId)
      .then((s) => !cancelled && setStatus(s))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workId, session]);

  const shelved = guest ? (saved.find((b) => b.workId === workId)?.status ?? null) : session ? status : null;

  async function choose(next: ReadingStatus | null) {
    setSheet(false);
    if (!supabase || loading || next === shelved) return;
    if (guest) return setGuestStatus(workId, next);
    setFailed(false);
    try {
      if (next) await setReadingStatus(supabase, workId, next);
      else await removeFromShelves(supabase, workId);
      captureShelving(workId, next, status);
      setStatus(next);
    } catch {
      setFailed(true);
    }
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => (shelved ? setSheet(true) : choose('want_to_read'))}
        accessibilityRole="button"
        accessibilityHint={shelved ? 'Moves the book to another shelf' : undefined}
        style={({ pressed }) => [
          styles.shelfButton,
          { backgroundColor: shelved ? theme.backgroundElement : theme.primary, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={{ color: shelved ? theme.text : theme.primaryText, fontWeight: '700', fontSize: 16 }}>
          {shelved ? `✓ ${READING_STATUS_LABELS[shelved]}  ▾` : 'Want to read'}
        </Text>
      </Pressable>
      {guest && shelved ? (
        <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 13 }}>
          Saved on this phone.{' '}
          <Text onPress={() => router.push('/sign-up')} accessibilityRole="link" style={{ color: theme.accent, fontWeight: '700' }}>
            Start your shelf
          </Text>{' '}
          to keep it, free.
        </Text>
      ) : failed ? (
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>Something went wrong. Try again?</Text>
      ) : null}

      {coming ? <ReminderButton workId={workId} title={title} /> : null}

      <BuyLink workId={workId} title={title} author={author} isbn={bookshopIsbn} coming={coming} fromAuthors={fromAuthors} />

      {session ? <YourReview workId={workId} status={status} onReviewed={onReviewed} /> : null}

      <ShelfStatusSheet
        book={sheet ? { title, status: shelved } : null}
        onChoose={choose}
        onJoin={
          guest
            ? () => {
                setSheet(false);
                router.push('/sign-up');
              }
            : undefined
        }
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', maxWidth: 320, width: '100%', marginHorizontal: 'auto', gap: spacing[2], marginTop: spacing[3] },
  shelfButton: { alignItems: 'center', borderRadius: radii.pill, paddingVertical: spacing[3] + 2, borderWidth: StyleSheet.hairlineWidth },
});
