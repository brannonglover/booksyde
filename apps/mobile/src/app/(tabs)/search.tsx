import {
  type BookLike,
  bookSeries,
  type CatalogBook,
  compactCount,
  formatRating,
  type BrowseDrawer,
  canAskLibrarian,
  getBrowseDrawers,
  getTagDrawers,
  getWishBooks,
  heldAlready,
  lifeYears,
  logSearchMiss,
  describesBook,
  LIBRARIAN_STACKS_WAIT_MS,
  maybeForLibrarian,
  namedInStacks,
  namesExactly,
  searchAuthors,
  searchCatalog,
  searchOpenLibrary,
  searchReaders,
  seriesLabel,
  tagBlurbs,
  type WiderStacksBook,
  wishFor,
  wishTitle,
} from '@booksyde/shared';
import { genreColor, mixHex, palette, radii, spacing } from '@booksyde/theme';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { BookCover } from '@/components/book-cover';
import { CoverFan } from '@/components/cover-fan';
import { Librarian, MoreWays } from '@/components/more-ways';
import { RequestSlip } from '@/components/request-slip';
import { SeriesLine } from '@/components/series-line';
import { Link, Text, TextInput } from '@/components/text';
import { ThemedView } from '@/components/themed-view';
import { VerifiedBadge } from '@/components/verified-badge';
import { TintWash } from '@/components/tint-wash';
import { inkOnDark } from '@/constants/inks';
import { BottomTabInset, DisplayFonts, Fonts, MaxContentWidth, DisplayMaxScale } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useQuickShelf } from '@/hooks/use-quick-shelf';
import { Grid } from '@/components/grid';
import { useBreakpoint, useColumns } from '@/hooks/use-breakpoint';
import { useTheme } from '@/hooks/use-theme';
import { AnalyticsEvent, capture as captureEvent } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { webUrl } from '@/lib/web-url';

// On web the tab bar floats over the top of the screen; start below it.
const WebTabBarHeight = 72;
const mono = Fonts.mono;

type Drawer = Awaited<ReturnType<typeof getTagDrawers>>[number];
type Found = {
  key: string;
  books: CatalogBook[];
  authors: Awaited<ReturnType<typeof searchAuthors>>;
  readers: Awaited<ReturnType<typeof searchReaders>>;
  error?: boolean;
  /** Nothing was filed under the moods or genres picked, so `books` are from a search without them. */
  pastFilter?: boolean;
};

/**
 * Our books for a search. If nothing is filed under the moods or genres picked,
 * it looks past them, so a filter left on doesn't hide a book (as on the website).
 */
async function searchShelves(client: NonNullable<typeof supabase>, term: string, tags: string[]) {
  const books = await searchCatalog(client, { q: term, tags, limit: 40 });
  if (books.length || !term || !tags.length) return { books, pastFilter: false };
  // An extra: if it fails, the wider stacks are still asked.
  return { books: await searchCatalog(client, { q: term, limit: 40 }).catch(() => []), pastFilter: true };
}

/**
 * Books from the wider stacks, through the website: it also asks Google Books
 * when Open Library doesn't have the one named. If the website can't answer,
 * Open Library is asked directly. Null when nobody answers.
 */
async function askStacks(term: string, signal: AbortSignal): Promise<WiderStacksBook[] | null> {
  try {
    const res = await fetch(`${webUrl}/api/stacks?q=${encodeURIComponent(term)}`, { signal });
    const json = (await res.json()) as { books?: WiderStacksBook[] | null };
    if (res.ok && json.books) return json.books;
  } catch {
    // Fall through to Open Library.
  }
  if (signal.aborted) return null;
  const books = await searchOpenLibrary(term, 9, { signal }, { skipForgotten: true }).catch(() => null);
  return books && books.map((b) => ({ ...b, workId: null }));
}

const suggestions = ['Jane Austen', 'frankenstien', '978-0-14-143951-8', 'gothic'];

function parseTags(raw: string | string[] | undefined) {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return (s ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => /^[a-z0-9-]{1,40}$/.test(t))
    .slice(0, 5);
}

/** The card catalogue: search by title, author, ISBN or feeling, or browse the drawers. */
export default function SearchScreen() {
  const theme = useTheme();
  const quick = useQuickShelf();
  const { session } = useSession();
  const router = useRouter();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { contentWidth } = useBreakpoint();
  const bookColumns = useColumns(1, { md: 2, xl: 3 });
  const params = useLocalSearchParams<{ q?: string; tags?: string }>();

  // Start from (and follow) the route params, e.g. a search from the home screen.
  const paramKey = `${params.q ?? ''}|${params.tags ?? ''}`;
  const [seenParams, setSeenParams] = useState(paramKey);
  const [q, setQ] = useState(params.q ?? '');
  const [tags, setTags] = useState(() => parseTags(params.tags));
  if (paramKey !== seenParams) {
    setSeenParams(paramKey);
    setQ(params.q ?? '');
    setTags(parseTags(params.tags));
  }

  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [browse, setBrowse] = useState<BrowseDrawer[]>([]);
  useEffect(() => {
    if (!supabase) return;
    getTagDrawers(supabase)
      .then(setDrawers)
      .catch(() => {});
    getBrowseDrawers(supabase)
      .then(setBrowse)
      .catch(() => {});
  }, []);

  const term = q.trim();
  const key = `${term}|${tags.join(',')}`;
  const browsing = !term && tags.length === 0;
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    const client = supabase;
    if (!client || (!term && tags.length === 0)) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      Promise.all([
        searchShelves(client, term, tags),
        term ? searchAuthors(client, term) : [],
        term ? searchReaders(client, term) : [],
      ])
        .then(([ours, authors, readers]) => !cancelled && setFound({ key, ...ours, authors, readers }))
        .catch(() => !cancelled && setFound({ key, books: [], authors: [], readers: [], error: true }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, term, tags]);

  const results = found?.key === key ? found : null;

  // The wider stacks (Open Library and Google Books) for books we don't hold yet: plain text searches only.
  // With a mood or genre picked they're only asked when nothing was filed under it, or whether a search for
  // the librarian names a book.
  const [stacks, setStacks] = useState<{ term: string; books: WiderStacksBook[] | null } | null>(null);
  const pastFilter = !!results?.pastFilter;
  const stacksWanted = term.length >= 2 && (tags.length === 0 || pastFilter);
  const stacksAsked = stacksWanted || maybeForLibrarian(term);
  useEffect(() => {
    if (!stacksAsked) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      void askStacks(term, abort.signal).then((books) => !abort.signal.aborted && setStacks({ term, books }));
    }, 450);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [term, stacksAsked]);
  const stacksNow = stacksAsked && stacks?.term === term ? stacks : null;
  // The book named goes first wherever it is: ours, then the wider stacks', then our looser matches (as on the website).
  const onFile = (results?.books ?? []).map((b) => ({ title: b.title, subtitle: b.subtitle, authors: authorNames(b) }));
  const namedOurs = stacksWanted ? (results?.books ?? []).filter((_, i) => namesExactly(term, onFile[i])) : [];
  const otherOurs = (results?.books ?? []).filter((b) => !namedOurs.includes(b));
  const namedStacks = results?.books.length ? namedInStacks(term, stacksNow?.books ?? [], onFile) : [];
  // Maybe the plot of a book, or the kind wanted: the wider stacks have a moment to know it by name, and if they
  // don't the librarian goes first, above "no cards" and loose matches (as on the website).
  const maybeDescribing =
    !!results &&
    !results.error &&
    describesBook(term, [
      ...results.books.map((b) => ({ title: b.title, subtitle: b.subtitle, authors: authorNames(b), series: bookSeries(b)?.name })),
      ...results.authors.map((a) => ({ title: '', authors: [a.name] })),
    ]);
  // A search the reader settled on, once they stop typing (as on the website).
  useEffect(() => {
    if (!results || results.error) return;
    const timer = setTimeout(() => {
      const { authors, readers } = results;
      // Books from past the filter don't count while the librarian may be answering instead of them.
      const books = results.pastFilter && maybeDescribing ? [] : results.books;
      const nothing = books.length + authors.length + readers.length === 0;
      // Kept for signed-in readers (the database ignores the rest), so we can write if the book turns up.
      if (nothing && tags.length === 0 && supabase) void logSearchMiss(supabase, term);
      captureEvent(AnalyticsEvent.SearchPerformed, {
        query: term,
        query_length: term.length,
        tags,
        book_results: books.length,
        author_results: authors.length,
        reader_results: readers.length,
        no_results: nothing,
      });
    }, 1200);
    return () => clearTimeout(timer);
    // Once per settled search: results changes only when a new search comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  // Settled once per search, so an answer under way isn't lost when slow stacks turn up.
  const [verdict, setVerdict] = useState<{ key: string; describing: boolean } | null>(null);
  if (maybeDescribing && stacksNow && verdict?.key !== key) {
    setVerdict({ key, describing: describesBook(term, (stacksNow.books ?? []).map((b) => ({ title: b.title, subtitle: b.subtitle, authors: b.authors.map((a) => a.name) }))) });
  }
  useEffect(() => {
    if (!maybeDescribing) return;
    const timer = setTimeout(() => setVerdict((v) => (v?.key === key ? v : { key, describing: true })), LIBRARIAN_STACKS_WAIT_MS);
    return () => clearTimeout(timer);
  }, [key, maybeDescribing]);
  const settled = verdict?.key === key ? verdict : null;
  const describing = maybeDescribing && !!settled?.describing;
  const listening = maybeDescribing && !settled;
  // The librarian is told of the filter, so a description keeps to it; only a book named is looked for past it.
  const lookedPast = pastFilter && !describing;
  const shown = results && pastFilter && describing ? { ...results, books: [] } : results;
  const filed = pastFilter ? 0 : (results?.books.length ?? 0);
  const askButton =
    results && !results.error && (stacksNow || !stacksWanted) && !describing && !listening && canAskLibrarian(term) ? (
      <Librarian key={`librarian-${key}`} term={term} tags={tags} automatic={false} />
    ) : null;
  const tagName = (slug: string) => drawers.find((d) => d.slug === slug)?.name ?? slug;
  // When it's the kind of book wanted, a shelf of ours that fits goes with the librarian: above
  // her for a visitor who'd have to sign in to ask, below her otherwise (as on the website).
  const wish = describing ? wishFor(term, tags) : null;
  const wishShelf = wish?.tags.length ? (
    <WishShelf
      key={`wish-${wish.tags.join(',')}`}
      tags={wish.tags}
      tagName={tagName}
      columns={bookColumns}
      onLongPress={quick.open}
      onMore={(slugs) => {
        setQ('');
        setTags(slugs);
      }}
    />
  ) : null;
  // One chip at a time: tapping a chip swaps it in; tapping the chosen one clears it.
  const toggleTag = (slug: string) => setTags((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [slug]));

  // Readers and authors go first when they're what the search found: no books,
  // or a handle typed with its @. Otherwise they follow the books.
  const peopleCount = results ? results.authors.length + results.readers.length : 0;
  const peopleFirst = !!shown && peopleCount > 0 && (shown.books.length === 0 || term.startsWith('@'));
  const people =
    results && peopleCount ? (
      <>
        {results.readers.length ? (
          <View style={{ gap: spacing[3] }}>
            <AsideHeading>READERS</AsideHeading>
            {results.readers.map((r) => (
              <ReaderPlate key={r.id} reader={r} />
            ))}
          </View>
        ) : null}
        {results.authors.length ? (
          <View style={{ gap: spacing[3] }}>
            <AsideHeading>AUTHORS</AsideHeading>
            {results.authors.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => router.push({ pathname: '/author/[id]', params: { id: a.id } })}
                accessibilityRole="link"
                style={({ pressed }) => [styles.authorRow, pressed && { opacity: 0.7 }]}
              >
                <View style={[styles.authorBadge, { borderColor: palette.gilt, backgroundColor: theme.backgroundElement }]}>
                  <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.authorInitials, { color: theme.text }]}>
                    {a.name
                      .split(/\s+/)
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </Text>
                  {/* The portrait sits over the initials, so a photo that fails to load still leaves them. */}
                  {a.photo_url ? (
                    <Image
                      source={{ uri: a.photo_url }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      contentPosition="top"
                      transition={150}
                      cachePolicy="memory-disk"
                      accessible={false}
                    />
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.authorName, { color: theme.text }]}>
                    {a.name}
                    {a.is_verified ? <VerifiedBadge size={14} /> : null}
                  </Text>
                  <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
                    {[lifeYears(a.birth_date, a.death_date), `${a.works} ${a.works === 1 ? 'book' : 'books'} on file`]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </>
    ) : null;

  return (
    <ThemedView style={styles.container}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Keep the search slip above the iPhone keyboard (and let results scroll clear of it).
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: (Platform.OS === 'web' ? WebTabBarHeight : insets.top) + spacing[6],
            paddingBottom: insets.bottom + BottomTabInset + spacing[7],
          },
        ]}
      >
        <View style={[styles.content, { maxWidth: contentWidth }]}>
          <Text style={[styles.kicker, { color: theme.accent }]}>THE CARD CATALOGUE</Text>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.title, { color: theme.text }]}>
            {/* A no-break space keeps "looking for" together: on a phone it drops to the second line whole. */}
            What are you <Text style={{ fontFamily: DisplayFonts.italic, color: theme.accent }}>{'looking for'}</Text>?
          </Text>
          <Text style={[styles.lede, { color: theme.textSecondary }]}>
            A title, an author, an ISBN off the back cover, or whatever you remember of the plot. We forgive typos.
          </Text>

          {/* Brass label holder with a typed slip inside */}
          <View style={styles.brass}>
            <View style={styles.slip}>
              <View accessibilityElementsHidden importantForAccessibility="no" style={styles.lens}>
                <View style={styles.lensRing} />
                <View style={styles.lensHandle} />
              </View>
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Title, author, ISBN, plot…"
                placeholderTextColor="#8A7F72"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="while-editing"
                accessibilityLabel="Search the catalogue"
                style={styles.input}
              />
              {q && Platform.OS !== 'ios' ? (
                <Pressable onPress={() => setQ('')} accessibilityLabel="Clear search" hitSlop={10}>
                  <Text style={{ color: '#8A7F72', fontSize: 16 }}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {browsing ? (
            <Browse drawers={browse} onAsk={setQ} onDrawer={(slug) => setTags([slug])} />
          ) : listening ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
              <ActivityIndicator color={theme.accent} />
              <Text style={{ flex: 1, color: theme.textSecondary, fontSize: 15 }}>Looking for your book…</Text>
            </View>
          ) : (
            <View style={{ gap: spacing[6] }}>
              {describing && !session ? wishShelf : null}
              {describing && canAskLibrarian(term) ? <Librarian key={`librarian-${key}`} term={term} tags={tags} automatic /> : null}
              {describing && session ? wishShelf : null}

              {/* Under the librarian, "No cards" and chips with nothing to narrow only get in the way; a picked one stays, to clear. */}
              {describing && !shown?.books.length && !tags.length ? null : (
                <View style={[styles.summary, { borderBottomColor: theme.border }]}>
                  {describing && !shown?.books.length ? null : (
                    <Text style={[styles.summaryText, { color: theme.textSecondary }]}>
                      {results
                        ? `${[
                            filed ? `${filed} ${filed === 1 ? 'CARD' : 'CARDS'}` : 'NO CARDS',
                            results.readers.length ? `${results.readers.length} ${results.readers.length === 1 ? 'READER' : 'READERS'}` : null,
                            results.authors.length ? `${results.authors.length} ${results.authors.length === 1 ? 'AUTHOR' : 'AUTHORS'}` : null,
                          ]
                            .filter(Boolean)
                            .join(', ')} FILED UNDER `
                        : 'LEAFING THROUGH THE DRAWERS… '}
                      <Text style={{ color: theme.text }}>
                        {[term ? `“${term.toUpperCase()}”` : null, ...tags.map((t) => tagName(t).toUpperCase())]
                          .filter(Boolean)
                          .join(' + ')}
                      </Text>
                    </Text>
                  )}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {drawers
                      .filter((d) => (d.kind === 'mood' || d.kind === 'genre') && (d.works > 0 || tags.includes(d.slug)))
                      .sort((a, b) => Number(tags.includes(b.slug)) - Number(tags.includes(a.slug)))
                      .map((d) => {
                        const on = tags.includes(d.slug);
                        const ink = genreColor(d.slug);
                        return (
                          <Pressable
                            key={d.slug}
                            onPress={() => toggleTag(d.slug)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            style={[
                              styles.chip,
                              on
                                ? { backgroundColor: ink.bg, borderColor: ink.bg }
                                : { backgroundColor: 'transparent', borderColor: theme.border },
                            ]}
                          >
                            <View style={[styles.chipDot, { backgroundColor: ink.dot }]} />
                            <Text style={[styles.chipLabel, { color: on ? ink.fg : theme.textSecondary, fontWeight: on ? '700' : '500' }]}>
                              {d.name}
                              {on ? '  ✕' : ''}
                            </Text>
                          </Pressable>
                        );
                      })}
                  </ScrollView>
                  {lookedPast ? (
                    <View style={{ gap: spacing[2] }}>
                      <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
                        Nothing filed under {tags.map(tagName).join(' + ')}, so we looked everywhere.
                      </Text>
                      <Pressable onPress={() => setTags([])} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
                        <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 15 }}>Clear the filter</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  {describing && !shown?.books.length ? (
                    <Pressable onPress={() => setTags([])} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
                      <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 15 }}>Search for this without the filter</Text>
                    </Pressable>
                  ) : null}
                </View>
              )}

              {!shown ? (
                <ActivityIndicator color={theme.accent} style={{ marginTop: spacing[6] }} />
              ) : shown.books.length + shown.authors.length + shown.readers.length === 0 ? (
                // Plain text searches go straight to the wider stacks, which show the empty card if they come up dry.
                (stacksWanted || describing) && !shown.error ? null : <EmptyDrawer
                  term={term}
                  error={shown.error}
                  onClear={() => (tags.length ? setTags([]) : setQ(''))}
                  hasTags={tags.length > 0}
                />
              ) : (
                <>
                  {peopleFirst ? people : null}
                  {/* One card a row on a phone; two or three across on iPad, as on the web. */}
                  {shown.books.length ? (
                    <View style={{ gap: spacing[4] }}>
                      {namedOurs.length ? (
                        <Grid columns={bookColumns} gap={spacing[4]}>
                          {namedOurs.map((book) => (
                            <CatalogueCard key={book.id} book={book} onLongPress={() => quick.open(book)} />
                          ))}
                        </Grid>
                      ) : null}
                      {namedStacks.length ? (
                        <View style={{ gap: spacing[3], paddingBottom: spacing[3] }}>
                          <Text style={[styles.summaryText, { color: theme.textSecondary }]}>NOT ON BOOKSYDE YET: ADD IT</Text>
                          {namedStacks.map((b) => (
                            <RequestSlip key={b.olid} book={b} />
                          ))}
                        </View>
                      ) : null}
                      {otherOurs.length ? (
                        <Grid columns={bookColumns} gap={spacing[4]}>
                          {otherOurs.map((book) => (
                            <CatalogueCard key={book.id} book={book} onLongPress={() => quick.open(book)} />
                          ))}
                        </Grid>
                      ) : null}
                    </View>
                  ) : null}
                  {peopleFirst ? null : people}
                </>
              )}

              {shown && stacksWanted && (lookedPast || !tags.length) ? (
                <WiderStacks
                  term={term}
                  stacks={stacksNow}
                  onFile={onFile}
                  headline={shown.books.length === 0 && !describing}
                  empty={
                    shown.authors.length + shown.readers.length === 0 ? (
                      <EmptyDrawer
                        term={term}
                        stacksChecked
                        hasTags={false}
                        onClear={() => {
                          setQ('');
                          setTags([]);
                        }}
                      />
                    ) : null
                  }
                />
              ) : null}

              {askButton}

              {shown && stacksWanted && (lookedPast || !tags.length) && !shown.error ? (
                <MoreWays key={term} term={term} headline={shown.books.length === 0} />
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>
      {quick.sheet}
    </ThemedView>
  );
}

function authorNames(book: CatalogBook) {
  return [...book.work_contributors]
    .filter((c) => c.role === 'author')
    .sort((a, b) => a.position - b.position)
    .map((c) => c.authors.name);
}

/** Our own books for a reader who says how they'd like one to feel, found by mood and genre: no AI, no sign-in. */
function WishShelf({
  tags,
  tagName,
  columns,
  onLongPress,
  onMore,
}: {
  tags: string[];
  tagName: (slug: string) => string;
  columns: number;
  onLongPress: (book: CatalogBook) => void;
  onMore: (tags: string[]) => void;
}) {
  const theme = useTheme();
  const [shelf, setShelf] = useState<Awaited<ReturnType<typeof getWishBooks>> | null>(null);
  const wanted = tags.join(',');
  useEffect(() => {
    if (!supabase) return;
    let gone = false;
    getWishBooks(supabase, wanted.split(','))
      .then((s) => !gone && setShelf(s))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [wanted]);
  if (!shelf?.books.length) return null;
  return (
    <View style={{ gap: spacing[4] }}>
      <View style={{ gap: spacing[1] }}>
        <Text style={[styles.summaryText, { color: theme.textSecondary }]}>FROM OUR SHELVES</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cabinetTitle, { color: theme.text }]}>{wishTitle(shelf.tags)}</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>Filed under {shelf.tags.map(tagName).join(' + ')}</Text>
      </View>
      <Grid columns={columns} gap={spacing[4]}>
        {shelf.books.map((book) => (
          <CatalogueCard key={book.id} book={book} onLongPress={() => onLongPress(book)} />
        ))}
      </Grid>
      <Pressable onPress={() => onMore(shelf.tags)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 15 }}>See more like these</Text>
      </Pressable>
    </View>
  );
}

function WiderStacks({
  term,
  stacks,
  onFile,
  headline,
  empty,
}: {
  term: string;
  stacks: { books: WiderStacksBook[] | null } | null;
  onFile: BookLike[];
  headline: boolean;
  /** Shown instead when nothing turned up here or in the stacks. */
  empty: React.ReactNode;
}) {
  const theme = useTheme();
  const named = namedInStacks(term, stacks?.books ?? [], onFile);
  const rest = (stacks?.books ?? []).filter((b) => !named.includes(b) && !heldAlready(b, onFile));
  // With books of ours above, the ones named are up there already.
  const books = (onFile.length ? rest : [...named, ...rest]).slice(0, 6);
  if (stacks?.books && books.length === 0) return headline ? empty : null;
  return (
    <View style={[{ gap: spacing[4] }, !headline && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: spacing[6] }]}>
      <View style={{ gap: spacing[1] }}>
        <Text style={[styles.summaryText, { color: theme.textSecondary }]}>NOT ON BOOKSYDE YET</Text>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cabinetTitle, { color: theme.text }]}>
          From the <Text style={{ fontFamily: DisplayFonts.italic, color: theme.accent }}>wider stacks</Text>
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
          {headline ? 'We don’t have it on our shelves yet, but these are out there. ' : ''}
          Add one and it joins the catalogue, ready to shelve and review. Courtesy of Open Library{books.some((b) => b.googleId) ? ' and Google Books' : ''}.
        </Text>
      </View>
      {!stacks ? (
        <ActivityIndicator color={theme.accent} />
      ) : stacks.books === null ? (
        <Text style={{ color: theme.textSecondary }}>The wider stacks aren’t answering right now. Try again in a moment.</Text>
      ) : (
        books.map((b) => <RequestSlip key={b.olid} book={b} />)
      )}
    </View>
  );
}

function AsideHeading({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <View style={styles.asideHeading}>
      <Text style={[styles.asideLabel, { color: theme.textSecondary }]}>{children}</Text>
      <View style={[styles.asideRule, { backgroundColor: theme.border }]} />
    </View>
  );
}

function CatalogueCard({ book, onLongPress }: { book: CatalogBook; onLongPress: () => void }) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const authors = [...book.work_contributors]
    .filter((x) => x.role === 'author')
    .sort((a, b) => a.position - b.position)
    .map((x) => x.authors);
  const byline = authors.map((a) => a.name).join(' & ') || 'Unknown';
  const subjects = [...book.work_tags]
    .filter((t) => t.votes > 0 && (t.tags.kind === 'genre' || t.tags.kind === 'mood'))
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 3)
    .map((t) => t.tags);
  const tint = book.cover_color ?? (subjects[0] ? genreColor(subjects[0].slug).dot : null) ?? palette.gilt;
  const series = bookSeries(book);
  const rating = formatRating(Number(book.avg_rating));

  return (
    <Link href={{ pathname: '/book/[id]', params: { id: book.id } }} asChild>
      <Pressable
        onLongPress={onLongPress}
        delayLongPress={400}
        accessibilityHint="Press and hold to put it on a shelf"
        // Link (asChild) only passes a plain style through, so the pressed look is tracked by hand.
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={StyleSheet.flatten([
          styles.card,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: pressed ? mixHex(theme.border, theme.text, 0.25) : theme.border,
            transform: [{ translateY: pressed ? -2 : 0 }],
          },
        ])}
      >
        <TintWash color={tint} />
        <BookCover title={book.title} author={byline} src={book.cover_url} color={book.cover_color} width={96} />
        <View style={styles.cardBody}>
          {book.coming || book.first_published_year ? (
            <Text style={[styles.cardYear, { color: theme.textSecondary }]}>{book.coming ?? book.first_published_year}</Text>
          ) : null}
          <Text numberOfLines={2} maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cardTitle, { color: theme.text }]}>
            {book.title}
          </Text>
          {book.subtitle ? (
            <Text numberOfLines={1} style={[styles.cardSubtitle, { color: theme.textSecondary }]}>{book.subtitle}</Text>
          ) : null}
          <Text numberOfLines={1} style={[styles.cardByline, { color: theme.text }]}>
            <Text style={{ color: theme.textSecondary }}>by </Text>
            <Text style={{ fontWeight: '500' }}>{byline}</Text>
          </Text>
          {series ? <SeriesLine label={seriesLabel(series)} /> : null}

          {book.ratings_count > 0 || subjects.length ? (
            <View style={styles.cardTags}>
              {book.ratings_count > 0 ? (
                <View
                  style={[styles.ratingPill, { backgroundColor: mixHex(theme.backgroundElement, theme.highlight, 0.15) }]}
                  accessibilityLabel={`Rated ${rating} from ${book.ratings_count} ${book.ratings_count === 1 ? 'rating' : 'ratings'}`}
                >
                  <Text style={[styles.pillText, { color: theme.text, fontWeight: '600' }]}>
                    <Text style={{ color: theme.highlight }}>★</Text> {rating}{' '}
                    <Text style={{ color: theme.textSecondary, fontWeight: '400' }}>({compactCount(book.ratings_count)})</Text>
                  </Text>
                </View>
              ) : null}
              {subjects.map((t) => (
                <View key={t.slug} style={[styles.subjectPill, { borderColor: theme.border }]}>
                  <View style={[styles.subjectDot, { backgroundColor: genreColor(t.slug).dot }]} />
                  <Text style={[styles.pillText, { color: theme.textSecondary }]}>{t.name}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}

function ReaderPlate({ reader }: { reader: Found['readers'][number] }) {
  const dark = useColorScheme() === 'dark';
  const theme = useTheme();
  const ink = reader.theme_color ?? palette.green;
  const name = reader.display_name || reader.username;
  return (
    <Link href={{ pathname: '/u/[username]', params: { username: reader.username } }} asChild>
      <Pressable style={StyleSheet.flatten([styles.plate, { borderColor: dark ? inkOnDark(ink) : ink, backgroundColor: dark ? '#5E4C3B' : '#FBF5E8' }])}>
        <Avatar name={name} src={reader.avatar_url} ink={ink} size={40} style={styles.plateBadge} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.authorName, { color: dark ? palette.paper : palette.ink }]}>{name}</Text>
          <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12 }}>
            @{reader.username}
            {reader.is_private ? ' · 🔒' : ''} · {compactCount(reader.followers_count)}{' '}
            {reader.followers_count === 1 ? 'follower' : 'followers'}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

/** Nothing turned up: three blank covers fanned like books just pulled off a shelf, and a way back out. */
function EmptyDrawer({
  term,
  error,
  hasTags,
  stacksChecked = false,
  onClear,
}: {
  term: string;
  error?: boolean;
  hasTags: boolean;
  stacksChecked?: boolean;
  onClear: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.empty, { borderColor: theme.border }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.fan}>
        <View style={[styles.fanSide, { backgroundColor: 'rgba(139,58,43,0.7)', transform: [{ translateX: 12 }, { rotate: '-12deg' }] }]} />
        <View style={styles.fanMiddle}>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.fanMark}>?</Text>
        </View>
        <View style={[styles.fanSide, { backgroundColor: 'rgba(184,137,58,0.8)', transform: [{ translateX: -12 }, { rotate: '12deg' }] }]} />
      </View>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.emptyTitle, { color: theme.text }]}>{error ? 'The catalogue is stuck' : 'Nothing turned up'}</Text>
      <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
        {error
          ? 'We couldn’t reach the catalogue. Check your connection and try again.'
          : `${term ? `We couldn’t find “${term}” ${stacksChecked ? 'here, on Open Library or on Google Books' : 'on Booksyde'}. ` : ''}${
              hasTags ? 'Try another mood or genre, or clear the filter.' : stacksChecked
                ? 'Try a shorter word or an author’s surname, or describe what you remember of the book.'
                : 'Try a shorter word, an author’s surname, or the ISBN on the back.'
            }`}
      </Text>
      <Pressable onPress={onClear} style={[styles.emptyButton, { borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '600' }}>
          {hasTags && term ? `Search “${term}” without filters` : 'Browse by mood & genre'}
        </Text>
      </Pressable>
    </View>
  );
}

function Browse({ drawers, onAsk, onDrawer }: { drawers: BrowseDrawer[]; onAsk: (q: string) => void; onDrawer: (slug: string) => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing[7] }}>
      <View style={styles.suggestions}>
        <Text style={{ color: theme.textSecondary, fontSize: 14 }}>Try asking for</Text>
        {suggestions.map((s) => (
          <Pressable key={s} onPress={() => onAsk(s)} style={[styles.suggestion, { borderColor: theme.border }]}>
            <Text style={[styles.mono, { color: theme.text }]}>{s}</Text>
          </Pressable>
        ))}
      </View>
      <ShelfRow title="Browse by mood" blurb="Start with how you want a book to feel." drawers={drawers.filter((d) => d.kind === 'mood')} onDrawer={onDrawer} />
      <ShelfRow title="Browse by genre" blurb="Or pick a genre you already love." drawers={drawers.filter((d) => d.kind === 'genre')} onDrawer={onDrawer} />
    </View>
  );
}

/**
 * A mood or genre shelf: one row of cards that scrolls sideways, so the whole
 * catalogue of moods and genres fits on a phone in about one screen. Each card
 * is the web's browse card stood upright: a fan of covers, the name and count,
 * and a line on what it's like.
 */
function ShelfRow({ title, blurb, drawers, onDrawer }: { title: string; blurb: string; drawers: BrowseDrawer[]; onDrawer: (slug: string) => void }) {
  const theme = useTheme();
  const { md } = useBreakpoint();
  const columns = useColumns(1, { md: 4, lg: 5, xl: 6 });
  if (drawers.length === 0) return null;
  // iPad has room for the whole shelf at once, so the cards stand in a grid instead of scrolling sideways.
  if (md) {
    return (
      <View style={{ gap: spacing[2] }}>
        <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cabinetTitle, { color: theme.text }]}>{title}</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 15 }}>{blurb}</Text>
        <Grid columns={columns} gap={10} style={{ paddingTop: spacing[3] }}>
          {drawers.map((d) => (
            <ShelfCard key={d.slug} drawer={d} onPress={() => onDrawer(d.slug)} fill />
          ))}
        </Grid>
      </View>
    );
  }
  return (
    <View style={{ gap: spacing[2] }}>
      <Text maxFontSizeMultiplier={DisplayMaxScale} style={[styles.cabinetTitle, { color: theme.text }]}>{title}</Text>
      <Text style={{ color: theme.textSecondary, fontSize: 15 }}>{blurb}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shelfScroll} contentContainerStyle={styles.shelfRow}>
        {drawers.map((d) => (
          <ShelfCard key={d.slug} drawer={d} onPress={() => onDrawer(d.slug)} />
        ))}
      </ScrollView>
    </View>
  );
}

/** `fill` stretches the card to its grid cell (iPad) instead of the phone row's fixed width. */
function ShelfCard({ drawer, onPress, fill }: { drawer: BrowseDrawer; onPress: () => void; fill?: boolean }) {
  const theme = useTheme();
  const tint = genreColor(drawer.slug).dot;
  const empty = drawer.works === 0;
  return (
    <Pressable
      disabled={empty}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${drawer.name}, ${drawer.works} ${drawer.works === 1 ? 'book' : 'books'}`}
      style={(state) => {
        // react-native-web adds `hovered`; native only knows `pressed`.
        const active = state.pressed || (state as { hovered?: boolean }).hovered;
        return [
          styles.shelfCard,
          fill && styles.shelfCardFill,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: active ? tint : theme.border,
            opacity: empty ? 0.6 : 1,
            transform: [{ translateY: active ? -2 : 0 }],
          },
        ];
      }}
    >
      <CoverFan covers={drawer.covers} tint={tint} edge={theme.backgroundElement} />
      {/* Up to two lines, so "Historical Fiction 340" isn't cut short; the row's cards stretch to match. */}
      <Text numberOfLines={2} style={{ color: theme.text, fontSize: 16, fontWeight: '600', marginTop: spacing[3] }}>
        {drawer.name}
        {empty ? null : <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '400' }}>{`  ${compactCount(drawer.works)}`}</Text>}
      </Text>
      <Text numberOfLines={2} style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 17, marginTop: 2 }}>
        {empty ? 'Nothing tagged yet' : (tagBlurbs[drawer.slug] ?? `${drawer.works} books`)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { alignItems: 'center' },
  content: { width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: spacing[5], gap: spacing[5] },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  title: { fontFamily: DisplayFonts.regular, fontSize: 46, lineHeight: 54, textAlign: 'center' },
  lede: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  brass: {
    borderRadius: 14,
    padding: 3,
    backgroundColor: '#B8893A',
    borderTopColor: '#D9B46A',
    borderBottomColor: '#8E6827',
    shadowColor: '#1F1B16',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  slip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: 11,
    backgroundColor: '#FFFDF6',
    paddingHorizontal: spacing[4],
    paddingVertical: Platform.OS === 'ios' ? spacing[4] : spacing[2],
  },
  lens: { width: 22, height: 22 },
  lensRing: { position: 'absolute', top: 1, left: 1, width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: '#8E6827' },
  lensHandle: {
    position: 'absolute',
    top: 15,
    left: 13,
    width: 8,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#8E6827',
    transform: [{ rotate: '45deg' }],
  },
  input: { flex: 1, minWidth: 0, fontFamily: mono, fontSize: 17, color: palette.ink, paddingVertical: spacing[1] },
  summary: { gap: spacing[3], paddingBottom: spacing[4], borderBottomWidth: StyleSheet.hairlineWidth },
  summaryText: { fontFamily: mono, fontSize: 12, letterSpacing: 1.2 },
  chips: { gap: spacing[2], paddingRight: spacing[5] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipLabel: { fontSize: 14 },
  card: {
    flexDirection: 'row',
    // Fills its grid cell on iPad, so cards side by side match heights.
    flexGrow: 1,
    gap: spacing[4],
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 16,
    padding: spacing[4],
  },
  cardBody: { flex: 1, minWidth: 0 },
  cardYear: { fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
  cardTitle: { fontFamily: DisplayFonts.regular, fontSize: 26, lineHeight: 28, marginTop: 2 },
  cardSubtitle: { fontSize: 14, marginTop: 4 },
  cardByline: { fontSize: 14, marginTop: 6 },
  cardTags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: spacing[4] },
  ratingPill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  subjectDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 12 },
  mono: { fontFamily: mono, fontSize: 13, lineHeight: 20 },
  asideHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginTop: spacing[4] },
  asideLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 3 },
  asideRule: { flex: 1, height: StyleSheet.hairlineWidth },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[1] },
  authorBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  authorInitials: { fontFamily: DisplayFonts.regular, fontSize: 20 },
  authorName: { fontFamily: DisplayFonts.regular, fontSize: 21, lineHeight: 24 },
  plate: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], borderWidth: 3, borderStyle: 'solid', borderRadius: 3, padding: spacing[3] },
  plateBadge: { borderWidth: 2, borderColor: palette.gilt },
  empty: {
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radii.lg,
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[7],
    gap: spacing[2],
    marginTop: spacing[4],
  },
  fan: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', height: 80, marginBottom: spacing[4] },
  fanSide: { width: 44, height: 64, borderRadius: 3 },
  fanMiddle: {
    zIndex: 1,
    width: 56,
    height: 80,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.green,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
  },
  fanMark: { fontFamily: DisplayFonts.regular, fontSize: 28, color: palette.gilt },
  emptyTitle: { fontFamily: DisplayFonts.regular, fontSize: 30, lineHeight: 34, textAlign: 'center' },
  emptyBody: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 360 },
  emptyButton: { marginTop: spacing[3], borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  suggestion: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing[3], paddingVertical: 4 },
  cabinetTitle: { fontFamily: DisplayFonts.regular, fontSize: 36, lineHeight: 38 },
  shelfScroll: { marginHorizontal: -spacing[5] },
  shelfRow: { gap: 10, paddingHorizontal: spacing[5], paddingTop: spacing[3], paddingBottom: spacing[1] },
  shelfCard: { width: 156, borderWidth: 1, borderRadius: 16, padding: spacing[3] },
  shelfCardFill: { width: 'auto', flexGrow: 1 },
});
