import {
  deleteMyReview,
  getMyReadingStatus,
  getMyReview,
  READING_STATUS_LABELS,
  removeFromShelves,
  setReadingStatus,
  upsertReview,
} from '@booksyde/shared';
import type { ReadingStatus } from '@booksyde/types';
import { radii, spacing } from '@booksyde/theme';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { BuyLink } from '@/components/buy-link';
import { ShelfStatusSheet } from '@/components/shelf-status-sheet';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture, captureShelving } from '@/lib/analytics';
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
  onReviewed,
}: {
  workId: string;
  title: string;
  author?: string;
  bookshopIsbn: string | null;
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

      <BuyLink workId={workId} title={title} author={author} isbn={bookshopIsbn} />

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

type Mine = { rating: number | null; body: string | null; hasSpoilers: boolean };

const WORDS = ['', 'Didn’t like it', 'It was OK', 'Liked it', 'Really liked it', 'Loved it'];

/** The reader's stars and note, once they've finished the book (or put it down), or already reviewed it. */
function YourReview({ workId, status, onReviewed }: { workId: string; status: ReadingStatus | null; onReviewed?: () => void }) {
  const theme = useTheme();
  const [ready, setReady] = useState(false);
  const [mine, setMine] = useState<Mine | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [writing, setWriting] = useState(false);
  const [body, setBody] = useState('');
  const [spoilers, setSpoilers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    getMyReview(supabase, workId)
      .then((r) => {
        if (cancelled) return;
        if (r) {
          const m = { rating: r.rating === null ? null : Number(r.rating), body: r.body, hasSpoilers: r.has_spoilers };
          setMine(m);
          setRating(m.rating);
          setBody(m.body ?? '');
          setSpoilers(m.hasSpoilers);
        }
        setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workId]);

  const finished = status === 'read' || status === 'did_not_finish';
  if (!ready || (!finished && !mine)) return null;

  async function save(next: { rating: number | null; body: string; hasSpoilers: boolean }) {
    if (!supabase) return;
    const text = next.body.trim();
    setBusy(true);
    setNote(null);
    try {
      if (next.rating === null && !text) {
        await deleteMyReview(supabase, workId);
        capture(AnalyticsEvent.BookReviewRemoved, { work_id: workId });
        setMine(null);
      } else {
        await upsertReview(supabase, {
          workId,
          rating: next.rating ?? undefined,
          body: text || undefined,
          hasSpoilers: text ? next.hasSpoilers : false,
        });
        capture(AnalyticsEvent.BookReviewed, { work_id: workId, rating: next.rating, has_note: Boolean(text), first: !mine });
        setMine({ rating: next.rating, body: text || null, hasSpoilers: text ? next.hasSpoilers : false });
      }
      setRating(next.rating);
      setBody(text);
      setWriting(false);
      onReviewed?.();
    } catch {
      setNote('That didn’t save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Tap a star to give that many; tap the same star again for half a star less.
  function tapStar(n: number) {
    const next = rating === n ? n - 0.5 : rating === n - 0.5 ? null : n;
    save({ rating: next, body: mine?.body ?? '', hasSpoilers: mine?.hasSpoilers ?? false });
  }

  const shown = rating ?? 0;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <Text style={{ color: theme.text, fontWeight: '700' }}>{mine?.rating ? 'Your rating' : 'How was it?'}</Text>
      <View style={styles.starRow}>
        <View style={styles.stars} accessibilityRole="adjustable" accessibilityLabel="Your rating">
          {[1, 2, 3, 4, 5].map((n) => {
            const fill = shown >= n ? 'full' : shown >= n - 0.5 ? 'half' : 'empty';
            return (
              <Pressable
                key={n}
                disabled={busy}
                onPress={() => tapStar(n)}
                accessibilityRole="button"
                accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}
                accessibilityState={{ selected: shown >= n - 0.5, disabled: busy }}
                hitSlop={4}
                style={({ pressed }) => [styles.star, { opacity: busy ? 0.6 : pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.starGlyph, { color: theme.border }]}>★</Text>
                {fill !== 'empty' ? (
                  <View style={[styles.starFill, fill === 'half' && { width: '50%' }]}>
                    <Text style={[styles.starGlyph, { color: theme.highlight }]}>★</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {rating ? <Text style={{ color: theme.textSecondary, fontSize: 14 }}>{WORDS[Math.ceil(rating)]}</Text> : null}
      </View>
      {rating ? <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Tap the same star again for half a star.</Text> : null}

      {writing ? (
        <View style={{ gap: spacing[3], marginTop: spacing[2] }}>
          <Text style={{ color: theme.text, fontWeight: '700' }}>A note in the margins</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={20000}
            placeholder="What stayed with you? Other readers will see this on the book’s page."
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundSelected, borderColor: theme.border }]}
            accessibilityLabel="A note in the margins"
          />
          <View style={styles.spoilerRow}>
            <Text style={{ color: theme.text, flex: 1, fontSize: 14 }}>It gives away part of the story (hide it behind a spoiler warning)</Text>
            <Switch value={spoilers} onValueChange={setSpoilers} accessibilityLabel="Contains spoilers" />
          </View>
          <View style={styles.actions}>
            <Pressable
              disabled={busy || (!body.trim() && rating === null)}
              onPress={() => save({ rating, body, hasSpoilers: spoilers })}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.saveButton,
                { backgroundColor: theme.primary, opacity: busy || (!body.trim() && rating === null) ? 0.6 : pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={{ color: theme.primaryText, fontWeight: '700' }}>{busy ? 'Saving…' : 'Save'}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setWriting(false);
                setBody(mine?.body ?? '');
                setSpoilers(mine?.hasSpoilers ?? false);
              }}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={{ gap: spacing[2], marginTop: spacing[1] }}>
          {mine?.body ? (
            <Text numberOfLines={3} style={{ color: theme.textSecondary }}>
              {mine.body}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable onPress={() => setWriting(true)} accessibilityRole="button" hitSlop={8}>
              <Text style={{ color: theme.accent, fontWeight: '700' }}>{mine?.body ? 'Edit your note' : 'Write a note in the margins'}</Text>
            </Pressable>
            {mine ? (
              <Pressable
                disabled={busy}
                onPress={() => save({ rating: null, body: '', hasSpoilers: false })}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={{ color: theme.textSecondary }}>Remove my review</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
      {note ? (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.textSecondary, fontSize: 14 }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', maxWidth: 320, width: '100%', marginHorizontal: 'auto', gap: spacing[2], marginTop: spacing[3] },
  shelfButton: { alignItems: 'center', borderRadius: radii.pill, paddingVertical: spacing[3] + 2, borderWidth: StyleSheet.hairlineWidth },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.xl, padding: spacing[4], gap: spacing[1], marginTop: spacing[2] },
  starRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  stars: { flexDirection: 'row' },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  starFill: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%', overflow: 'hidden', alignItems: 'flex-start', justifyContent: 'center' },
  starGlyph: { fontSize: 32, lineHeight: 40, width: 44, textAlign: 'center' },
  input: { minHeight: 120, borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.lg, padding: spacing[3], fontSize: 16, textAlignVertical: 'top' },
  spoilerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing[4] },
  saveButton: { borderRadius: radii.pill, paddingVertical: spacing[2] + 2, paddingHorizontal: spacing[5] },
});
