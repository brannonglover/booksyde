import { deleteMyReview, getMyReview, OWN_BOOK, upsertReview } from '@booksyde/shared';
import type { ReadingStatus } from '@booksyde/types';
import { radii, spacing } from '@booksyde/theme';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

type Mine = { rating: number | null; body: string | null; hasSpoilers: boolean };

const WORDS = ['', 'Didn’t like it', 'It was OK', 'Liked it', 'Really liked it', 'Loved it'];

/** The reader's stars and note, once they've finished the book (or put it down), or already reviewed it. */
export function YourReview({
  workId,
  status,
  onReviewed,
  onWriting,
}: {
  workId: string;
  status: ReadingStatus | null;
  onReviewed?: () => void;
  /** Told when the note's editor opens and closes. */
  onWriting?: (writing: boolean) => void;
}) {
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

  useEffect(() => {
    onWriting?.(writing);
  }, [onWriting, writing]);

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
    } catch (e) {
      setNote(e instanceof Error && e.message === OWN_BOOK ? OWN_BOOK : 'That didn’t save. Please try again.');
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
                <Text allowFontScaling={false} style={[styles.starGlyph, { color: theme.border }]}>★</Text>
                {fill !== 'empty' ? (
                  <View style={[styles.starFill, fill === 'half' && { width: '50%' }]}>
                    <Text allowFontScaling={false} style={[styles.starGlyph, { color: theme.highlight }]}>★</Text>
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
