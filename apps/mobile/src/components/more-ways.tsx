import { AnalyticsEvent, holdInputSchema, LIBRARIAN_PAUSE_MS, looksLikeDescription, type OpenLibraryBook, type TipKind, type TipSuggestion, wishFor } from '@booksyde/shared';
import { palette, radii, spacing } from '@booksyde/theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RequestSlip } from '@/components/request-slip';
import { Link, Text, TextInput } from '@/components/text';
import { DisplayFonts, DisplayMaxScale, Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { capture } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

/*
 * When the book isn't here or on Open Library: our librarian guesses it from
 * the reader's description (the search itself), or recommends something when
 * that's what they asked for, or they place a hold and we
 * keep looking and email when it turns up. Both go through the website (/api/tip-of-tongue, /api/holds),
 * signed in with the reader's own access token. The web search page has the same.
 */

type WebResult<T> = { ok: true; data: T } | { ok: false; error: string; status?: number };

async function callWeb<T>(path: string, body: unknown, { signedOutToo = false } = {}): Promise<WebResult<T>> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token && !signedOutToo) return { ok: false, error: 'Sign in first.', status: 401 };
  try {
    const res = await fetch(`${webUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, error: json.error ?? 'Something went wrong. Try again in a moment.', status: res.status };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'We couldn’t reach Booksyde. Check your connection and try again.' };
  }
}

export function MoreWays({ term, headline }: { term: string; headline: boolean }) {
  const theme = useTheme();
  const { session, loading } = useSession();
  const signedIn = Boolean(session);
  return (
    <View style={[{ gap: spacing[4] }, !headline && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: spacing[6] }]}>
      <View style={{ gap: spacing[1] }}>
        <Text style={[styles.kicker, { color: theme.textSecondary }]}>{headline ? 'STILL NOT IT?' : 'NOT FINDING IT?'}</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.heading, { color: theme.text }]}>
          Leave it <Text style={{ fontFamily: DisplayFonts.italic, color: theme.accent }}>with us</Text>
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
          Know exactly what it is, but nobody has catalogued it yet? Place a hold and we’ll keep looking. Can’t remember the title? Type what you do
          remember in the search box: the plot, a character, the cover.
        </Text>
      </View>
      {loading ? null : (
        <HoldSlip term={term} signedIn={signedIn} />
      )}
    </View>
  );
}

function PrimaryButton({ label, busyLabel, busy, onPress }: { label: string; busyLabel: string; busy: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: theme.primary, opacity: busy ? 0.7 : pressed ? 0.85 : 1 }]}
    >
      {busy ? <ActivityIndicator size="small" color={theme.primaryText} /> : null}
      <Text style={[styles.buttonText, { color: theme.primaryText }]}>{busy ? busyLabel : label}</Text>
    </Pressable>
  );
}

function SignInNote({ what }: { what: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: 'rgba(196,134,44,0.12)' }]}>
      <Text style={{ color: theme.text, fontSize: 14, lineHeight: 20 }}>
        <Link href="/sign-in" style={{ color: theme.accent, fontWeight: '700' }}>
          Sign in
        </Link>{' '}
        {what}
      </Text>
    </View>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const theme = useTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <TextInput
        placeholderTextColor={theme.textSecondary}
        style={[styles.field, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }, style]}
        {...rest}
      />
    </View>
  );
}

/* ------------------------------------------------------ Ask the librarian */

type Answer = { status: 'idle' } | { status: 'asking' } | { status: 'sign-in' } | { status: 'error'; error: string } | { status: 'answered'; kind: TipKind; suggestions: TipSuggestion[] };

/**
 * Puts the search to our librarian (Claude). With `automatic` it asks by
 * itself once the reader stops typing; otherwise it's one tap, for when search
 * found books but not the right one. `tags` are the
 * moods or genres picked. Render it with a key of both: a new search is a new question.
 */
export function Librarian({ term, tags, automatic }: { term: string; tags: string[]; automatic: boolean }) {
  const picked = tags.join(',');
  // What it looks like until she says.
  const looksLike: TipKind = wishFor(term) ? 'wanting' : 'remembering';
  const theme = useTheme();
  const [answer, setAnswer] = useState<Answer>({ status: automatic ? 'asking' : 'idle' });
  const gone = useRef(false);

  const ask = useCallback(async () => {
    const result = await callWeb<{ kind?: TipKind; suggestions: TipSuggestion[] }>(
      '/api/tip-of-tongue',
      { description: term, tags: picked ? picked.split(',') : [] },
      { signedOutToo: true },
    );
    if (gone.current) return;
    if (!result.ok) return setAnswer(result.status === 401 ? { status: 'sign-in' } : { status: 'error', error: result.error });
    // A website from before it could recommend doesn't say.
    const kind = result.data.kind ?? looksLike;
    setAnswer({ status: 'answered', kind, suggestions: result.data.suggestions });
    capture(AnalyticsEvent.LibrarianAnswered, {
      query: term,
      tags: picked ? picked.split(',') : [],
      automatic,
      kind,
      suggestions: result.data.suggestions.length,
    });
  }, [term, picked, looksLike, automatic]);

  useEffect(() => {
    gone.current = false;
    // Results follow keystrokes; wait for a pause so half a sentence isn't asked.
    const timer = automatic ? setTimeout(ask, LIBRARIAN_PAUSE_MS) : null;
    return () => {
      gone.current = true;
      if (timer) clearTimeout(timer);
    };
  }, [automatic, ask]);

  const askNow = () => {
    setAnswer({ status: 'asking' });
    void ask();
  };

  if (answer.status === 'idle') {
    return (
      <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.backgroundElement, alignItems: 'flex-start' }]}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>Not it?</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
          Describing a book, or after something to read? Our AI librarian can guess which one, or recommend a few.
        </Text>
        <PrimaryButton label="Ask the librarian" busyLabel="Asking…" busy={false} onPress={askNow} />
      </View>
    );
  }

  const wanting = (answer.status === 'answered' ? answer.kind : looksLike) === 'wanting';

  return (
    <View style={{ gap: spacing[4] }}>
      <View style={{ gap: spacing[1] }}>
        <Text style={[styles.kicker, { color: theme.textSecondary }]}>
          {wanting ? 'SOUNDS LIKE YOU’RE AFTER SOMETHING TO READ' : 'SOUNDS LIKE YOU’RE DESCRIBING A BOOK'}
        </Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.heading, { color: theme.text }]}>
          Ask the <Text style={{ fontFamily: DisplayFonts.italic, color: theme.accent }}>librarian</Text>
        </Text>
      </View>
      {answer.status === 'asking' ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
          <ActivityIndicator color={theme.accent} />
          <Text style={{ flex: 1, color: theme.textSecondary, fontSize: 15 }}>Asking the librarian… this can take a few seconds.</Text>
        </View>
      ) : answer.status === 'sign-in' ? (
        <SignInNote what={wanting ? 'and our librarian will pick some for you.' : 'and our librarian will take a guess.'} />
      ) : answer.status === 'error' ? (
        <View style={{ gap: spacing[2], alignItems: 'flex-start' }}>
          <Text style={{ color: theme.accent, fontSize: 14 }}>{answer.error}</Text>
          <PrimaryButton label="Try again" busyLabel="Asking…" busy={false} onPress={askNow} />
        </View>
      ) : answer.suggestions.length === 0 ? (
        <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
          Nothing comes to mind from that. Add a detail or two to your search ({wanting ? 'a genre, a mood, a book you loved' : 'a character’s name, where it’s set, roughly when you read it'}).
        </Text>
      ) : (
        <>
          <Text style={{ color: theme.text, fontWeight: '700' }}>
            {wanting ? 'You might like… ' : 'Could it be… '}
            <Text style={{ color: theme.textSecondary, fontWeight: '400' }}>{wanting ? '(picked by AI)' : '(guesses by AI)'}</Text>
          </Text>
          {answer.suggestions.map((s) => (
            <View key={`${s.title}|${s.author}`} style={{ gap: spacing[2] }}>
              {s.olid || s.workId ? <RequestSlip book={asSlip(s)} /> : <UncataloguedGuess suggestion={s} />}
              <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
                {wanting ? null : (
                  <Text style={{ fontWeight: '700', color: s.confidence === 'high' ? theme.accent : theme.text }}>
                    {s.confidence === 'high' ? 'Strong match · ' : s.confidence === 'medium' ? 'Good fit · ' : 'A guess · '}
                  </Text>
                )}
                {s.why}
              </Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function asSlip(s: TipSuggestion): OpenLibraryBook & { workId: string | null } {
  return {
    olid: s.olid ?? `held-${s.workId}`,
    title: s.title,
    subtitle: null,
    authors: [{ name: s.author, olid: null }],
    year: s.year,
    coverId: s.coverId,
    isbn13: null,
    isbns: [],
    editionCount: 1,
    readers: 0,
    pages: null,
    subjects: [],
    series: null,
    languages: [],
    workId: s.workId,
  };
}

/** Claude knows it, but nobody has catalogued it: a hold with the details filled in. */
function UncataloguedGuess({ suggestion: s }: { suggestion: TipSuggestion }) {
  const theme = useTheme();
  const [state, setState] = useState<'idle' | 'busy' | 'placed'>('idle');
  const [error, setError] = useState<string | null>(null);
  async function hold() {
    setState('busy');
    setError(null);
    const result = await callWeb<{ id: string }>('/api/holds', { title: s.title, author: s.author });
    if (!result.ok) {
      setState('idle');
      return setError(result.error);
    }
    setState('placed');
  }
  return (
    <View style={[styles.slip, { borderColor: theme.border }]}>
      {s.year ? <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{s.year}</Text> : null}
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>{s.title}</Text>
      <Text style={{ color: theme.text, fontSize: 14 }}>
        <Text style={{ color: theme.textSecondary }}>by </Text>
        {s.author}
      </Text>
      <Text style={{ color: theme.textSecondary, fontSize: 14 }}>Not catalogued anywhere we can reach yet.</Text>
      {state === 'placed' ? (
        <Text style={{ color: palette.green, fontWeight: '700' }}>On hold. We’ll email you when it turns up.</Text>
      ) : (
        <View style={{ gap: spacing[2], alignItems: 'flex-start' }}>
          <PrimaryButton label="Place a hold" busyLabel="Placing…" busy={state === 'busy'} onPress={hold} />
          {error ? <Text style={{ color: theme.accent, fontSize: 14 }}>{error}</Text> : null}
        </View>
      )}
    </View>
  );
}

/* ------------------------------------------------------------ Place a hold */

function HoldSlip({ term, signedIn }: { term: string; signedIn: boolean }) {
  const theme = useTheme();
  const isbnish = /^[\d\s-]{10,17}[\dXx]?$/.test(term.trim());
  const [title, setTitle] = useState(isbnish || looksLikeDescription(term) || wishFor(term) ? '' : term);
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState(isbnish ? term : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ id: string; title: string; duplicate: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function place() {
    const parsed = holdInputSchema.safeParse({ title, author, isbn });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the details and try again.');
    setBusy(true);
    setError(null);
    const result = await callWeb<{ id: string; duplicate: boolean }>('/api/holds', { title, author, isbn });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setPlaced({ id: result.data.id, title: parsed.data.title, duplicate: result.data.duplicate });
  }

  async function cancel() {
    if (!placed || !supabase) return;
    setBusy(true);
    const { error: cancelError } = await supabase.from('book_holds').delete().eq('id', placed.id);
    setBusy(false);
    if (cancelError) return setError('We couldn’t cancel it. Try again.');
    setPlaced(null);
    setNote('Hold cancelled.');
  }

  if (placed) {
    return (
      <View style={[styles.card, styles.placed]}>
        <Text style={[styles.cardKicker, { color: theme.accent }]}>ON HOLD</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: palette.ink }]}>{placed.title}</Text>
        <Text style={{ color: palette.ink, fontSize: 14, lineHeight: 20 }}>
          {placed.duplicate ? 'You already have a hold on this one. ' : ''}
          We’re looking now, and again every day. When it turns up we’ll add it to your Want to read shelf and send you an email.
        </Text>
        <Pressable onPress={cancel} disabled={busy} accessibilityRole="button" style={[styles.outline, { borderColor: 'rgba(31,27,22,0.3)' }]}>
          <Text style={{ color: palette.ink, fontWeight: '600' }}>{busy ? 'Cancelling…' : 'Cancel hold'}</Text>
        </Pressable>
        {error ? <Text style={{ color: theme.accent, fontSize: 14 }}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.card, { borderColor: theme.border, borderStyle: 'dashed' }]}>
      <Text style={[styles.cardKicker, { color: theme.accent }]}>PLACE A HOLD</Text>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>We’ll keep looking</Text>
      <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
        {note ? `${note} ` : ''}New releases and indie books often reach the catalogues late. We check every day and email you when it arrives.
      </Text>
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={300} />
      <Field label="Author" value={author} onChangeText={setAuthor} maxLength={200} placeholder="As it’s written on the cover" autoCapitalize="words" />
      <Field label="ISBN (optional)" value={isbn} onChangeText={setIsbn} maxLength={20} placeholder="978…" keyboardType="number-pad" />
      {signedIn ? (
        <View style={{ gap: spacing[2], alignItems: 'flex-start' }}>
          <PrimaryButton label="Place a hold" busyLabel="Placing…" busy={busy} onPress={place} />
          {error ? <Text style={{ color: theme.accent, fontSize: 14 }}>{error}</Text> : null}
        </View>
      ) : (
        <SignInNote what="so we know who to tell when it arrives." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { fontFamily: Fonts.mono, fontSize: 12, letterSpacing: 1.2 },
  heading: { fontFamily: DisplayFonts.regular, fontSize: 36, lineHeight: 38 },
  card: { borderWidth: 1, borderRadius: 16, padding: spacing[4], gap: spacing[3] },
  placed: { borderWidth: 3, borderColor: 'rgba(184,137,58,0.7)', backgroundColor: '#FBF5E8' },
  cardKicker: { fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  cardTitle: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 29 },
  field: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  note: { borderRadius: 12, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], borderRadius: radii.pill, paddingHorizontal: 16, paddingVertical: 8 },
  buttonText: { fontWeight: '600', fontSize: 15 },
  outline: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 6 },
  slip: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: spacing[4], gap: spacing[2] },
});
