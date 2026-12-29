import { authorPath } from "@booksyde/shared";
import { siteUrl } from "@/lib/site";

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

// ---------------------------------------------------------------------------
// schema.org structured data: tells Google a page is a book or an author, so it
// can match the page to searches for that title or name.

const absolute = (url: string | null | undefined) =>
  !url ? undefined : url.startsWith("/") ? `${siteUrl}${url}` : url;

/** First paragraph, trimmed: Google shows descriptions as snippets, not essays. */
const firstParagraph = (text: string | null | undefined) => text?.split(/\n{2,}/)[0]?.trim().slice(0, 1000) || undefined;

const bookFormats: Record<string, string> = {
  hardcover: "https://schema.org/Hardcover",
  paperback: "https://schema.org/Paperback",
  mass_market: "https://schema.org/Paperback",
  ebook: "https://schema.org/EBook",
  audiobook: "https://schema.org/AudiobookFormat",
};

type JsonLdBook = BookSignals & {
  id: string;
  title: string;
  subtitle: string | null;
  cover_url: string | null;
  first_published_year: number | null;
  release_date: string | null;
  original_language: string | null;
  avg_rating: number | string;
  editions: {
    isbn_13: string | null;
    format: string | null;
    publisher: string | null;
    published_date: string | null;
    page_count: number | null;
  }[];
};

export function bookJsonLd(book: JsonLdBook, authors: { id: string; name: string; slug: string | null; is_verified: boolean }[]) {
  const url = `${siteUrl}/books/${book.id}`;
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    "@id": url,
    url,
    name: book.title,
    alternativeHeadline: book.subtitle ?? undefined,
    author: authors.map((a) => ({ "@type": "Person", name: a.name, url: `${siteUrl}${authorPath(a)}` })),
    description: firstParagraph(book.description),
    image: absolute(book.cover_url),
    datePublished: book.release_date ?? (book.first_published_year ? String(book.first_published_year) : undefined),
    inLanguage: book.original_language ?? undefined,
    workExample: book.editions
      .filter((e) => e.isbn_13)
      .slice(0, 10)
      .map((e) => ({
        "@type": "Book",
        isbn: e.isbn_13,
        bookFormat: e.format ? bookFormats[e.format] : undefined,
        numberOfPages: e.page_count ?? undefined,
        publisher: e.publisher ? { "@type": "Organization", name: e.publisher } : undefined,
        datePublished: e.published_date ?? undefined,
      })),
    aggregateRating:
      book.ratings_count > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(book.avg_rating),
            ratingCount: book.ratings_count,
            bestRating: 5,
            worstRating: 0.5,
          }
        : undefined,
  };
}

type JsonLdAuthor = {
  id: string;
  slug: string | null;
  is_verified: boolean;
  name: string;
  bio: string | null;
  photo_url: string | null;
  birth_date: string | null;
  death_date: string | null;
};

export function authorJsonLd(author: JsonLdAuthor) {
  const url = `${siteUrl}${authorPath(author)}`;
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": url,
    url,
    name: author.name,
    description: firstParagraph(author.bio),
    image: absolute(author.photo_url),
    birthDate: author.birth_date ?? undefined,
    deathDate: author.death_date ?? undefined,
  };
}
