import type { Announcement } from "../../src/lib/announcement-email";

/*
 * Ratings and reviews, December 2026: once a reader marks a book Read or Did
 * not finish, a "How was it?" card on the book's page takes half-star ratings
 * and a note in the margins, with an optional spoiler warning. Notes show
 * under Marginalia on the book's page. Website on Dec 16, iPhone app Dec 17.
 * Sent as a launch, in December's holly-and-gilt dressing.
 */
export const announcement: Announcement = {
  slug: "2026-12-reviews",
  subject: "An early gift: ratings and reviews are here ★",
  preheader: "Give your last read the stars it deserves, and tell every reader who comes after you what you thought.",
  eyebrow: "New on Booksyde",
  title: "Star it. Say it.",
  titleEmphasis: "Share it.",
  launch: {
    badge: "Just unwrapped",
    intro:
      "We’ve been saving this one. Ratings and reviews are live on Booksyde, on the website and in the iPhone app. Finished a book that wrecked you? Gave up on one halfway through? Now you can say so.",
    showcase: {
      heading: "How was it?",
      stars: 5,
      words: "Loved it",
      note: "Stayed up until 2am to finish it, and I regret nothing.",
      spoilerLabel: "Contains spoilers · Show anyway",
    },
    highlights: [
      {
        title: "Rate it in a tap",
        body: "Give it up to five stars, and tap the same star again for a half. Some books are a 4½, and that’s just the truth.",
      },
      {
        title: "Leave a note in the margins",
        body: "Write what stayed with you. Your note shows in Marginalia on the book’s page, for every reader who comes after you.",
      },
      {
        title: "Spoil nothing",
        body: "Gave away the twist? Switch on the spoiler warning and your note stays hidden until a reader chooses to look.",
      },
    ],
  },
  paragraphs: [
    "To start, open any book you’ve marked Read or Did not finish and look for the new “How was it?” card. Changed your mind later? Edit or remove your review any time.",
    "Got ideas for making reviews even better? Reply to this email or write to support@booksyde.co. We read every one.",
  ],
  signOff: "Now go give your last read the stars it deserves.",
  footer: "You’re getting this one-time note because you have a Booksyde account. We only send these when something new arrives.",
  cta: { label: "Review your last read", path: "/" },
};
