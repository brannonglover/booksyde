import type { Announcement } from "../../src/lib/announcement-email";

/*
 * The bot flood of December 2026: from about Dec 9–10, automated traffic sent
 * thousands of searches to /search, the database ran out of room, and the
 * site often wouldn't load. Fixed the morning of Dec 12 with a Vercel
 * firewall challenge on /search and a database restart.
 */
export const announcement: Announcement = {
  slug: "2026-12-site-slowdown",
  subject: "Booksyde was slow this week. It’s fixed now.",
  preheader: "What happened between December 9 and 12, and what we did about it.",
  eyebrow: "A note from Booksyde",
  title: "Sorry for the slow pages.",
  titleEmphasis: "We’re back to full speed.",
  paragraphs: [
    "If you visited Booksyde between about December 9 and the morning of December 12, you may have found pages that took ages to load, or didn’t load at all. We’re sorry about that, and we wanted to tell you what happened.",
    "A large wave of automated traffic (bots, not people) started sending thousands of book searches to the site at once. Answering all of them used up our database, which left little room for real readers.",
    "On December 12 we put a check in front of book search that stops automated traffic before it reaches the database, and we restarted the database to clear the backlog. Pages are loading quickly again. We’re keeping that check in place, and real readers pass it on their own, so there’s nothing you need to do.",
    "Your account and your shelves were not affected. The bots were only running searches, which anyone can do without signing in. They didn’t get into accounts or personal information.",
    "If you tried to join, shelve a book or post in a club during those days and it didn’t go through, please give it another try. And if anything still seems off, just reply to this email or write to support@booksyde.co.",
  ],
  signOff: "Thank you for your patience, and happy reading.",
  footer: "You’re getting this one-time note because you have a Booksyde account. It’s about the service itself, not marketing.",
  cta: { label: "Open Booksyde", path: "/" },
};
