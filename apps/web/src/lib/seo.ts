/*
 * Which book pages are worth offering to search engines. Most of the catalogue is
 * imported from Open Library; a work with no description and no readers is a bare
 * title card, and Google tends to crawl those and then skip the whole site's books.
 * A book earns indexing once it has a description, or once a reader shelves or rates it.
 * Keep the two definitions below in step.
 */

type BookSignals = {
  description: string | null;
  shelved_count: number;
  ratings_count: number;
};

export function bookIsIndexable(book: BookSignals) {
  return Boolean(book.description?.trim()) || book.shelved_count > 0 || book.ratings_count > 0;
}

/** The same rule as a PostgREST `.or()` filter, for the sitemap query. */
export const indexableBookFilter = 'shelved_count.gt.0,ratings_count.gt.0,and(description.not.is.null,description.neq."")';
