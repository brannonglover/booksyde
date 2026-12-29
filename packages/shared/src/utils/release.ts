/*
 * When a book comes out. Dates are plain days ("2027-03-04"), read as UTC so
 * they never slip to the day before.
 */

type Release = { release_date: string | null; release_confirmed: boolean };

/** "Mar 4, 2027" */
export const formatDay = (day: string) =>
  new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Coming Mar 4, 2027" for a book still to come, "Expected Mar 4, 2027" while the date may move; null once it's out. */
export function comingLabel(book: Release, now = new Date()): string | null {
  if (!book.release_date || book.release_date <= now.toISOString().slice(0, 10)) return null;
  return `${book.release_confirmed ? "Coming" : "Expected"} ${formatDay(book.release_date)}`;
}
