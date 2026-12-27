/** Plain words of a search or title: lower case, without accents, apostrophes or punctuation. */
export const wordsOf = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
