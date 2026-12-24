/** Booksyde's Amazon Associates tag. It's public: it appears in every link. */
export const AMAZON_TAG = "booksyde-20";

/**
 * A search of Amazon's books for the title and author, credited to Booksyde.
 * Not a link to one product: the ISBNs we hold are often an old printing or a translation.
 *
 * Website only, which is why this isn't in @booksyde/shared: Amazon doesn't allow
 * these links in a mobile app it hasn't approved, and can close the account over it.
 */
export function amazonUrl(title: string, author?: string | null) {
  const params = new URLSearchParams({
    k: [title, author].filter(Boolean).join(" "),
    i: "stripbooks",
    tag: AMAZON_TAG,
  });
  return `https://www.amazon.com/s?${params}`;
}
