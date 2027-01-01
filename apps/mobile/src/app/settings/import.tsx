import {
  GOODREADS_BATCH_SIZE,
  type GoodreadsBook,
  type GoodreadsRowOutcome,
  goodreadsSearchTitle,
  importPace,
  importTimeLeft,
  NotAGoodreadsExportError,
  parseGoodreadsExport,
  READING_STATUS_LABELS,
} from '@booksyde/shared';
import { radii, spacing } from '@booksyde/theme';
import type { ReadingStatus } from '@booksyde/types';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { FormError, PrimaryButton, SecondaryButton } from '@/components/auth-form';
import { Loading } from '@/components/page-chrome';
import { Link, Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { clearImport, importBatch, loadImport, type Outcomes, type SavedImport, saveImport } from '@/lib/goodreads-import';
import { useSession } from '@/lib/session';

/**
 * Bring your books from Goodreads: pick the export, see what's in it, then
 * shelve it batch by batch. Progress is kept on the phone, so closing the app
 * just pauses it. Mirrors apps/web/src/app/settings/import.
 */

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const statusOrder: ReadingStatus[] = ['read', 'reading', 'want_to_read', 'did_not_finish'];

type Phase =
  | { kind: 'pick'; error?: string }
  | { kind: 'review'; fileName: string; books: GoodreadsBook[] }
  | { kind: 'importing'; books: GoodreadsBook[]; outcomes: Outcomes; secondsLeft: number }
  | { kind: 'finished'; books: GoodreadsBook[]; outcomes: Outcomes; stopped: string | null };

const doneCount = (outcomes: Outcomes) => outcomes.filter((o) => o !== null).length;
const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function GoodreadsImportScreen() {
  const theme = useTheme();
  const { session, profile, loading } = useSession();
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [includeReviews, setIncludeReviews] = useState(true);
  const [saved, setSaved] = useState<SavedImport | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const cancelled = useRef(false);
  const fileName = useRef('');

  // An import left part-way on this phone: offer to carry on.
  useEffect(() => {
    loadImport().then((found) => setSaved(found && doneCount(found.outcomes) < found.books.length ? found : null));
  }, []);

  async function pickFile() {
    setPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain', 'public.comma-separated-values-text'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if ((asset.size ?? 0) > MAX_FILE_BYTES) return setPhase({ kind: 'pick', error: 'That file is larger than any Goodreads export we’ve seen.' });
      const books = parseGoodreadsExport(await new File(asset.uri).text());
      if (!books.length) return setPhase({ kind: 'pick', error: 'That export has no books in it.' });
      setPhase({ kind: 'review', fileName: asset.name, books });
    } catch (e) {
      setPhase({
        kind: 'pick',
        error: e instanceof NotAGoodreadsExportError ? `${e.message} It should be named something like goodreads_library_export.csv.` : 'We couldn’t read that file.',
      });
    } finally {
      setPicking(false);
    }
  }

  /** Shelve every book whose outcome is still empty (or, with `retry`, couldn't be checked last time). */
  async function run(books: GoodreadsBook[], start: Outcomes, reviews: boolean, { retry = false } = {}) {
    cancelled.current = false;
    setSaved(null);
    const outcomes: Outcomes = start.map((o) => (retry && o === 'error' ? null : o));
    const pending = outcomes.flatMap((o, i) => (o === null ? [i] : []));
    const timings: { rows: number; seconds: number }[] = [];
    const remaining = () => outcomes.filter((o) => o === null).length;
    const save = () => saveImport({ fileName: fileName.current, books, includeReviews: reviews, outcomes, savedAt: Date.now() });
    let stopped: string | null = null;
    setPhase({ kind: 'importing', books, outcomes: [...outcomes], secondsLeft: remaining() * importPace(timings) });
    save();

    for (let at = 0; at < pending.length; at += GOODREADS_BATCH_SIZE) {
      if (cancelled.current) {
        stopped = 'You paused the import. Everything so far is shelved; come back here any time to carry on.';
        break;
      }
      const indices = pending.slice(at, at + GOODREADS_BATCH_SIZE);
      const batch = indices.map((i) => books[i]);
      const began = Date.now();
      let result = await importBatch(batch, reviews);
      if (!result.ok && result.error === 'failed') result = await importBatch(batch, reviews);
      if (!result.ok && result.error !== 'failed') {
        stopped =
          result.error === 'signed-out'
            ? 'You were signed out partway through. Sign in and come back here to carry on: books already shelved are kept.'
            : 'Adding books to the catalogue isn’t switched on right now, so the import can’t run.';
        break;
      }
      const rows: GoodreadsRowOutcome[] = result.ok ? result.outcomes : batch.map(() => 'error');
      indices.forEach((i, n) => (outcomes[i] = rows[n]));
      timings.push({ rows: indices.length, seconds: (Date.now() - began) / 1000 });
      save();
      setPhase({ kind: 'importing', books, outcomes: [...outcomes], secondsLeft: remaining() * importPace(timings) });
    }
    if (!stopped) clearImport();
    setPhase({ kind: 'finished', books, outcomes, stopped });
  }

  if (!loading && !session) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text, textAlign: 'center' }]}>
          Sign in to bring your books from Goodreads.
        </Text>
      </View>
    );
  }
  if (loading || saved === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Loading />
      </View>
    );
  }

  const card = [styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }];
  const muted = { color: theme.textSecondary, fontSize: 15, lineHeight: 22 };

  let body: React.ReactNode;
  if (phase.kind === 'pick' && saved) {
    const done = doneCount(saved.outcomes);
    const left = saved.books.length - done;
    body = (
      <View style={card}>
        <Text style={[styles.kicker, { color: theme.textSecondary }]}>{(saved.fileName || 'Your Goodreads export').toUpperCase()}</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>Pick up where you left off</Text>
        <Text style={muted}>
          {done.toLocaleString()} of {saved.books.length.toLocaleString()} books done. The other {left.toLocaleString()} take{' '}
          {importTimeLeft(left * importPace([]))}.
        </Text>
        <PrimaryButton
          label="Carry on"
          onPress={() => {
            fileName.current = saved.fileName;
            setIncludeReviews(saved.includeReviews);
            run(saved.books, saved.outcomes, saved.includeReviews);
          }}
        />
        <SecondaryButton
          label="Start over with a new file"
          onPress={() => {
            clearImport();
            setSaved(null);
          }}
        />
      </View>
    );
  } else if (phase.kind === 'pick') {
    body = (
      <>
        <Text style={muted}>Your shelves, dates, ratings and reviews, carried over in one go. Nothing is posted to your followers’ feeds.</Text>
        {[
          'On Goodreads (in a browser), open My Books, then Import and export.',
          'Press Export Library, wait a moment, then download the file it makes. Save it to Files.',
          'Choose that .csv file here.',
        ].map((step, i) => (
          <View key={i} style={[card, styles.step]}>
            <Text style={[styles.stepNumber, { color: theme.accent }]}>{i + 1}</Text>
            <Text style={{ color: theme.text, fontSize: 15, lineHeight: 21, flex: 1 }}>{step}</Text>
          </View>
        ))}
        <FormError message={phase.error} />
        <PrimaryButton label="Choose your Goodreads export" busy={picking} onPress={pickFile} />
      </>
    );
  } else if (phase.kind === 'review') {
    const { books } = phase;
    const byStatus = statusOrder.map((s) => [s, books.filter((b) => b.status === s).length] as const).filter(([, n]) => n);
    const ratings = books.filter((b) => b.rating).length;
    const reviews = books.filter((b) => b.review).length;
    const big = books.length > 200;
    body = (
      <>
        <View style={card}>
          <Text style={[styles.kicker, { color: theme.textSecondary }]}>{phase.fileName.toUpperCase()}</Text>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
            {books.length.toLocaleString()} {books.length === 1 ? 'book' : 'books'} ready to shelve
          </Text>
          <View style={styles.grid}>
            {byStatus.map(([status, n]) => (
              <View key={status} style={[styles.stat, { backgroundColor: theme.background }]}>
                <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{READING_STATUS_LABELS[status]}</Text>
                <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.statValue, { color: theme.text }]}>{n.toLocaleString()}</Text>
              </View>
            ))}
          </View>
          <Text style={muted}>
            {ratings.toLocaleString()} {ratings === 1 ? 'rating' : 'ratings'} and {reviews.toLocaleString()} {reviews === 1 ? 'review' : 'reviews'}.
          </Text>
        </View>
        {ratings || reviews ? (
          <Pressable
            onPress={() => setIncludeReviews((v) => !v)}
            accessibilityRole="switch"
            accessibilityState={{ checked: includeReviews }}
            style={[card, styles.toggle]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>Bring my ratings and reviews</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
                They show on each book’s page like any other review here, unless your profile is private.
              </Text>
            </View>
            <Switch value={includeReviews} onValueChange={setIncludeReviews} trackColor={{ true: theme.primary }} accessibilityLabel="Bring my ratings and reviews" />
          </Pressable>
        ) : null}
        <Text style={muted}>
          Books already on your shelves stay where they are. Books we don’t have yet are fetched from Open Library and Google Books, so{' '}
          {big ? 'this one' : 'it'} takes {importTimeLeft(books.length * importPace([]))}.
          {big ? ' You can close the app and come back: it carries on from where it stopped.' : ''}
        </Text>
        <PrimaryButton
          label={`Shelve ${books.length.toLocaleString()} ${books.length === 1 ? 'book' : 'books'}`}
          onPress={() => {
            fileName.current = phase.fileName;
            run(books, books.map(() => null), includeReviews);
          }}
        />
        <SecondaryButton label="Choose a different file" onPress={() => setPhase({ kind: 'pick' })} />
      </>
    );
  } else if (phase.kind === 'importing') {
    const { books, outcomes, secondsLeft } = phase;
    const done = doneCount(outcomes);
    const next = outcomes.indexOf(null);
    const current = books[next === -1 ? books.length - 1 : next];
    body = (
      <View style={card} accessibilityLiveRegion="polite">
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>Shelving your books…</Text>
        <View
          style={[styles.track, { backgroundColor: theme.border }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: books.length, now: done }}
        >
          <View style={[styles.fill, { backgroundColor: theme.primary, width: `${Math.max(2, Math.round((done / books.length) * 100))}%` }]} />
        </View>
        <View style={styles.row}>
          <Text numberOfLines={1} style={{ color: theme.textSecondary, flex: 1, fontSize: 14 }}>
            Looking for <Text style={{ color: theme.text, fontStyle: 'italic' }}>{goodreadsSearchTitle(current.title)}</Text>
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 14, fontVariant: ['tabular-nums'] }}>
            {done.toLocaleString()} / {books.length.toLocaleString()}
          </Text>
        </View>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>{capitalised(importTimeLeft(secondsLeft))} left.</Text>
        <Text style={muted}>You can leave this screen or close the app: it pauses, and picks up where it stopped when you come back here.</Text>
        <SecondaryButton label="Pause after this batch" onPress={() => (cancelled.current = true)} />
      </View>
    );
  } else {
    body = (
      <Summary
        {...phase}
        username={profile?.username ?? null}
        onAgain={() => setPhase({ kind: 'pick' })}
        onRetry={() => run(phase.books, phase.outcomes, includeReviews, { retry: true })}
        onResume={() => run(phase.books, phase.outcomes, includeReviews)}
      />
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      {body}
    </ScrollView>
  );
}

function Summary({
  books,
  outcomes,
  stopped,
  username,
  onAgain,
  onRetry,
  onResume,
}: {
  books: GoodreadsBook[];
  outcomes: Outcomes;
  stopped: string | null;
  username: string | null;
  onAgain: () => void;
  onRetry: () => void;
  onResume: () => void;
}) {
  const theme = useTheme();
  const count = (...kinds: GoodreadsRowOutcome[]) => outcomes.filter((o) => o !== null && kinds.includes(o)).length;
  const added = count('added');
  const already = count('updated', 'unchanged');
  const unchecked = count('error');
  const left = outcomes.filter((o) => o === null).length;
  const missing = outcomes.flatMap((o, i) => (o === 'not_found' || o === 'error' ? [books[i]] : []));
  const card = [styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }];

  return (
    <>
      <View style={card}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
          {added ? `${added.toLocaleString()} ${added === 1 ? 'book' : 'books'} shelved` : stopped ? 'Import paused' : 'All caught up'}
        </Text>
        {stopped ? <Text style={{ color: theme.accent, fontSize: 15, lineHeight: 22 }}>{stopped}</Text> : null}
        {unchecked ? (
          <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
            {unchecked.toLocaleString()} {unchecked === 1 ? 'book' : 'books'} couldn’t be checked just now (the book sources were busy). Trying again
            usually finds them.
          </Text>
        ) : null}
        <View style={styles.grid}>
          {(
            [
              ['Newly shelved', added],
              ['Already here', already],
              ['Not found', missing.length],
            ] as const
          ).map(([label, n]) => (
            <View key={label} style={[styles.stat, { backgroundColor: theme.background }]}>
              <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{label}</Text>
              <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.statValue, { color: theme.text }]}>{n.toLocaleString()}</Text>
            </View>
          ))}
        </View>
        {stopped && left ? <PrimaryButton label={`Carry on with the other ${left.toLocaleString()}`} onPress={onResume} /> : null}
        {unchecked && !left ? <PrimaryButton label={unchecked === 1 ? 'Try it again' : `Try those ${unchecked.toLocaleString()} again`} onPress={onRetry} /> : null}
        {username ? (
          <Link href={{ pathname: '/u/[username]', params: { username } }} asChild>
            <Pressable accessibilityRole="link" style={[styles.outline, { borderColor: theme.border }]}>
              <Text style={{ color: theme.text, fontWeight: '700' }}>See your shelves</Text>
            </Pressable>
          </Link>
        ) : null}
        <SecondaryButton label="Import another file" onPress={onAgain} />
      </View>

      {missing.length ? (
        <View style={{ gap: spacing[3] }}>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>We couldn’t find these</Text>
          <Text style={{ color: theme.textSecondary, fontSize: 15 }}>Search for them by hand from the Search tab.</Text>
          <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, gap: 0, padding: 0 }]}>
            {missing.slice(0, 300).map((b, i) => (
              <View key={i} style={[styles.missing, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }]}>
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700' }}>
                  {goodreadsSearchTitle(b.title)}
                </Text>
                {b.author ? (
                  <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 14 }}>
                    {b.author}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
          {missing.length > 300 ? <Text style={{ color: theme.textSecondary }}>…and {(missing.length - 300).toLocaleString()} more.</Text> : null}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[8] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6] },
  title: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34 },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.lg, padding: spacing[5], gap: spacing[3] },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], padding: spacing[4] },
  stepNumber: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  stat: { borderRadius: radii.md, padding: spacing[3], minWidth: 96, flexGrow: 1 },
  statValue: { fontFamily: DisplayFonts.regular, fontSize: 28, lineHeight: 32, marginTop: 2 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing[3] },
  outline: { borderWidth: 1, borderRadius: radii.pill, paddingVertical: spacing[3], alignItems: 'center' },
  missing: { paddingHorizontal: spacing[4], paddingVertical: spacing[3], gap: 2 },
});
