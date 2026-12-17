/**
 * Helpers that turn community data (tag votes, rating counts) into the
 * friendly, mood-first language Booksyde uses on book pages.
 */

type Tag = { slug: string; name: string; kind: string };
/** `seeded`: a starting mood read from the description rather than a reader's vote (see the starting_moods migration). */
type VotedTag = { votes: number; seeded?: boolean; tags: Tag | null };

/** Where and how a book is best read, keyed by its strongest mood. */
const bestEnjoyed: Record<string, string> = {
  cozy: "under a blanket with a pot of tea",
  funny: "somewhere you can laugh out loud",
  dark: "after midnight, with the lamps turned low",
  tense: "when nobody can interrupt you",
  emotional: "with tissues within reach",
  hopeful: "at the start of something new",
  adventurous: "on a long train journey",
  reflective: "on a slow Sunday morning",
  mysterious: "on a foggy evening by the window",
};

export type BookVibe = {
  /** Moods with their share of the strongest mood's votes (0–1), strongest first. */
  moods: { slug: string; name: string; strength: number }[];
  /**
   * Where the moods come from: readers' votes (possibly alongside starting moods), only the
   * starting moods read from the description, or nowhere yet (no moods).
   */
  moodsFrom: "readers" | "description" | null;
  tropes: Tag[];
  genres: Tag[];
  /** 0 = slow, 1 = medium, 2 = fast; null when readers haven't said. */
  pace: 0 | 1 | 2 | null;
  /** "Best enjoyed …" phrase from the strongest mood, if we have one. */
  bestEnjoyed: string | null;
};

export function bookVibe(workTags: VotedTag[]): BookVibe {
  const tags = workTags
    .filter((t): t is VotedTag & { tags: Tag } => t.tags !== null)
    .sort((a, b) => b.votes - a.votes);
  const ofKind = (kind: string) => tags.filter((t) => t.tags.kind === kind);

  // A mood whose last vote was taken back stays in work_tags with 0 votes; it isn't a mood any more.
  const moodTags = ofKind("mood").filter((t) => t.votes > 0);
  const top = moodTags[0]?.votes ?? 1;
  const moods = moodTags.map((t) => ({ slug: t.tags.slug, name: t.tags.name, strength: t.votes / top }));
  // A starting mood counts as one vote, so more than one means readers voted for it too.
  const readersVoted = moodTags.some((t) => (t.seeded ? t.votes > 1 : true));
  const moodsFrom = moods.length === 0 ? null : readersVoted ? "readers" : "description";

  const paceSlug = ofKind("pace")[0]?.tags.slug;
  const pace = paceSlug === "slow-paced" ? 0 : paceSlug === "medium-paced" ? 1 : paceSlug === "fast-paced" ? 2 : null;

  return {
    moods,
    moodsFrom,
    tropes: ofKind("trope").map((t) => t.tags),
    genres: ofKind("genre").map((t) => t.tags),
    pace,
    bestEnjoyed: moods.map((m) => bestEnjoyed[m.slug]).find(Boolean) ?? null,
  };
}

export type Verdict = {
  total: number;
  /** Share of ratings that are 4★ or higher (0–1). */
  lovedShare: number;
  /** False when the share would mislead: too few ratings, or none at 4★+. Show the count instead. */
  showShare: boolean;
  headline: string;
  /** Counts per star level, 5 → 1, for a single stacked bar. */
  segments: { stars: number; ratings: number }[];
};

/** Below this many ratings a percentage swings on one reader, so we show the count instead. */
const MIN_RATINGS_FOR_SHARE = 5;

/** A one-line verdict instead of a histogram: "Most readers loved it". */
export function ratingVerdict(distribution: { stars: number; ratings: number }[]): Verdict {
  const segments = [...distribution].sort((a, b) => b.stars - a.stars);
  const total = segments.reduce((sum, d) => sum + d.ratings, 0);
  const loved = segments.filter((d) => d.stars >= 4).reduce((sum, d) => sum + d.ratings, 0);
  const lovedShare = total ? loved / total : 0;
  const showShare = total >= MIN_RATINGS_FOR_SHARE && loved > 0;
  const headline =
    total === 0
      ? "No verdict yet"
      : total < MIN_RATINGS_FOR_SHARE
        ? "Too soon to say"
        : lovedShare >= 0.75
        ? "Readers adore it"
        : lovedShare >= 0.55
          ? "Most readers loved it"
          : lovedShare >= 0.35
            ? "Readers are divided"
            : "A tough sell for many";
  return { total, lovedShare, showShare, headline, segments };
}
