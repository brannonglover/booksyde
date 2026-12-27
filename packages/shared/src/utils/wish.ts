import { tagBlurbs } from "../queries/search";
import { wordsOf } from "./words";

/*
 * A search that asks for a recommendation ("book that will grab me first
 * page", "something cozy") instead of naming a book or describing one half
 * remembered. We match the feeling asked for to our moods and genres, without
 * AI, so there are books to show straight away, signed in or not.
 *
 * This only has to catch the plain cases. The librarian decides for herself
 * what a search means (see apps/web/src/lib/tip-of-tongue.ts).
 */

/** What readers say when they want each mood. Matched against plain words: lower case, no apostrophes. */
const MOOD_WORDS: [slug: string, words: RegExp][] = [
  [
    "tense",
    /\b(grabs?|hooks?|hooked|grips?|gripping|page ?turners?|cant put (it |them |this )?down|unputdownable|edge of my seat|suspense(ful)?|fast paced|one sitting|keeps? me (up|reading)|addictive|bingeable|tense|thrilling|sucks? me in|pulls? me in|draws? me in)\b/,
  ],
  ["cozy", /\b(cozy|cosy|comfort(ing)?|gentle|low stakes|curl up)\b/],
  ["dark", /\b(dark|disturbing|creepy|scary|scares? me|haunting|twisted|unsettling|messed up)\b/],
  ["emotional", /\b(cry|sob|tears?|emotional|heart ?(breaking|wrenching)|breaks? my heart|tear ?jerkers?|sad)\b/],
  ["funny", /\b(funny|laugh|hilarious|humou?r(ous)?|comedy|comedies|comic)\b/],
  ["hopeful", /\b(hopeful|uplifting|feel ?good|happy|inspiring|inspirational|cheers? me up|heart ?warming)\b/],
  ["mysterious", /\b(mysterious|twists?|twisty|keeps? me guessing)\b/],
  ["reflective", /\b(makes? me think|thoughtful|reflective|thought ?provoking|quiet|profound)\b/],
  ["adventurous", /\b(adventur(e|es|ous)|quests?|swashbuckling|swept away)\b/],
];

const GENRE_WORDS: [slug: string, words: RegExp][] = [
  ["science-fiction", /\b(science fiction|sci ?fi)\b/],
  ["historical-fiction", /\bhistorical\b/],
  ["non-fiction", /\b(non ?fiction|true (story|stories))\b/],
  ["literary-fiction", /\bliterary\b/],
  ["young-adult", /\b(young adult|ya)\b/],
  ["biography", /\b(biograph(y|ies)|memoirs?)\b/],
  ["thriller", /\bthrillers?\b/],
  ["mystery", /\b(myster(y|ies)|whodunn?its?|detective)\b/],
  ["fantasy", /\b(fantasy|fantasies|romantasy)\b/],
  ["romance", /\b(romances?|romantic|love story|love stories)\b/],
  ["horror", /\bhorror\b/],
  ["gothic", /\bgothic\b/],
  ["poetry", /\b(poetry|poems?)\b/],
  ["classics", /\bclassics?\b/],
];

const GENRES = new Set(GENRE_WORDS.map(([slug]) => slug));

const BOOK = /\b(books?|reads?|novels?|story|stories|something|thrillers?|romances?|myster(y|ies)|fantasy|memoirs?|classics?)\b/;

/** They're after a book they've met before, whatever else they say about it. */
const REMEMBERING =
  /\b(remember|forgot(ten)?|(?<!(should|can|could|do|to) )i (once )?read|ive read|read (it|this|one)|years ago|as a (kid|child|teen(ager)?)|in (school|high school|college)|cant (think|recall|find|place)|(what|whats) (is )?(the|that) (book|title|name)|name of)\b/;

/** Asks for a book outright, however long the search. */
const ASKS =
  /\b(recommend(ed|ations?)?|suggest(ions?)?|(what|which)( \w+)? (should|can|to|do) (i )?read|what to read|in the mood for|(books?|something|novels?|reads?|stories) (like|similar to)|cant put (it |them |this )?down|page ?turners?|unputdownable)\b/;

/** "…that will grab me", "…to make me laugh": asks for one, if it's about a book. */
const DOES_TO_ME = /\b(grab|hook|grip|suck|pull|draw|keep|make|leave|scare|cheer|break|blow|help|take|give)s? (me|my)\b/;

/** Asks for one in a short search; in a long one it's just as likely the start of a plot. */
const WANTS = /\b(looking for|i want|i need|give me|find me|want (a|an|some)|need (a|an|some)|something|anything|good|best|great|books|novels|reads|stories)\b/;
const SHORT = 8;

/**
 * What a reader is asking for, or null when the search doesn't ask for a
 * recommendation. `tags` are the drawers to look in: any already picked, then
 * the moods and genre asked for. It's empty when nothing said fits one.
 */
export function wishFor(q: string, picked: string[] = []): { tags: string[] } | null {
  if (q.trim().startsWith("@")) return null;
  const words = wordsOf(q);
  const text = words.join(" ").replace(/\b(can not|cannot|could not|couldnt)\b/g, "cant");
  if (words.length < 2 || REMEMBERING.test(text)) return null;

  // "not too dark", "nothing sad": what they don't want.
  const wanted = text.replace(/\b(not|no|never|without|isnt|arent|nothing|less)( (too|very|so|that|really|super|overly|a|an|any))* \w+/g, " ");
  const moods = MOOD_WORDS.filter(([, re]) => re.test(wanted)).map(([slug]) => slug);
  const genre = GENRE_WORDS.find(([, re]) => re.test(wanted))?.[0];
  const feels = moods.length > 0 || genre !== undefined;

  const asks =
    (words.length >= 3 && ASKS.test(text)) ||
    (DOES_TO_ME.test(text) && BOOK.test(text)) ||
    (feels && words.length <= SHORT && WANTS.test(text));
  if (!asks) return null;

  // One genre at a time: hardly any book is filed under two.
  const tags = [...picked, ...moods.slice(0, 2), ...(genre && !picked.some((t) => GENRES.has(t)) ? [genre] : [])];
  return { tags: [...new Set(tags)].filter((t) => Object.hasOwn(tagBlurbs, t)) };
}

const MOOD_TITLES: Record<string, string> = {
  tense: "Hard to put down",
  cozy: "Something cozy",
  dark: "On the dark side",
  emotional: "Keep the tissues close",
  funny: "Good for a laugh",
  hopeful: "To lift your spirits",
  mysterious: "To keep you guessing",
  reflective: "Something to think about",
  adventurous: "To sweep you away",
};

/** A heading for the books found for a wish, from the drawers they came out of. */
export function wishTitle(tags: string[]) {
  const mood = tags.filter((t) => t in MOOD_TITLES).at(-1);
  return mood ? MOOD_TITLES[mood] : "Ones to try";
}
