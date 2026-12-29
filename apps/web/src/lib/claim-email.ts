import { colors } from "@booksyde/theme";

/*
 * The letters to authors: about their claim (approved, turned down, a question
 * from us, or access taken away) and about books they've asked us to add or
 * correct. Pure, like welcome-email.ts, and dressed the same way.
 */

export type ClaimLetterKind = "approved" | "rejected" | "needs_info" | "revoked";

export type ClaimLetter = {
  kind: ClaimLetterKind;
  /** What to call the reader, or null for a plain hello. */
  name: string | null;
  authorName: string;
  /** What the reviewer wrote, if anything. */
  message: string | null;
  url: string;
  siteUrl: string;
};

const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const SANS = "'Plus Jakarta Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const COPY: Record<ClaimLetterKind, (author: string) => { subject: string; headline: [string, string]; body: string; cta: string }> = {
  approved: (a) => ({
    subject: `You’re verified: ${a} on Booksyde`,
    headline: ["It’s official.", "The page is yours."],
    body: `We’ve verified you as ${a}. Your author page now carries a verified badge, and Author Studio is open: add your photo, tell readers about yourself and choose a book to feature.`,
    cta: "Open Author Studio",
  }),
  needs_info: (a) => ({
    subject: `A question about your claim for ${a}`,
    headline: ["Nearly there.", "One question first."],
    body: `We’re looking at your claim for ${a}’s page and need a little more from you before we can approve it.`,
    cta: "Answer in Author Studio",
  }),
  rejected: (a) => ({
    subject: `About your claim for ${a}`,
    headline: ["We couldn’t", "verify this one."],
    body: `We’ve looked at your claim for ${a}’s page and couldn’t confirm it from what we have. If you can show us more, you’re welcome to claim it again.`,
    cta: "See your claim",
  }),
  revoked: (a) => ({
    subject: `Your access to ${a}’s page has ended`,
    headline: ["A change to", "your author page."],
    body: `You no longer manage ${a}’s page on Booksyde. Your own account, shelves and reviews are just as they were. If you think this is a mistake, reply to this email.`,
    cta: "Open Booksyde",
  }),
};

export function renderClaimLetter(letter: ClaimLetter) {
  return renderLetter({
    ...letter,
    ...COPY[letter.kind](letter.authorName),
    why: "You’re getting this because you claimed an author page on Booksyde.",
  });
}

export type BookLetter = {
  approved: boolean;
  correction: boolean;
  name: string | null;
  bookTitle: string;
  message: string | null;
  url: string;
  siteUrl: string;
};

export function renderBookLetter(letter: BookLetter) {
  const { approved, correction, bookTitle: book } = letter;
  return renderLetter({
    ...letter,
    ...(approved
      ? {
          subject: correction ? `Your changes to ${book} are live` : `${book} is on Booksyde`,
          headline: correction ? ["All put right.", "Thank you."] : ["On the shelf.", "Go and see."],
          body: correction
            ? `We’ve checked your changes to ${book}, and readers can see them now.`
            : `We’ve checked ${book} and it’s in the catalogue, on your author page and in search. Readers can shelve it now.`,
          cta: "See the book",
        }
      : {
          subject: `About your request for ${book}`,
          headline: ["We couldn’t", "make this change."],
          body: `We’ve looked at what you sent about ${book} and haven’t made the change. Here’s why. You’re welcome to send it again.`,
          cta: "Open My Books",
        }),
    why: "You’re getting this because you asked us about a book in Author Studio.",
  });
}

/** To an author whose update an admin has taken down, with why. */
export function renderTakenDownLetter(letter: { name: string | null; authorName: string; title: string; message: string; url: string; siteUrl: string }) {
  return renderLetter({
    ...letter,
    subject: "We’ve taken down one of your updates",
    headline: ["About an update", "you posted."],
    body: `We’ve taken “${letter.title}” off ${letter.authorName}’s page, so readers can’t see it. Here’s why. If you’ve put it right, or think we’re mistaken, reply to this email.`,
    cta: "Open the update",
    why: "You’re getting this because you manage an author page on Booksyde.",
  });
}

type Letter = {
  name: string | null;
  message: string | null;
  url: string;
  siteUrl: string;
  subject: string;
  headline: string[];
  body: string;
  cta: string;
  /** Why they're getting it, at the foot. */
  why: string;
};

function renderLetter(letter: Letter): { subject: string; html: string; text: string } {
  const scheme = colors.light;
  const copy = letter;
  const hello = letter.name ? `Hi ${letter.name},` : "Hello,";
  const quote = letter.message
    ? `<blockquote style="margin:0 0 20px;padding:12px 16px;border-left:3px solid ${scheme.highlight};background:${scheme.surfaceRaised};font-size:15px;line-height:1.6;white-space:pre-line;">${escape(letter.message)}</blockquote>`
    : "";
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(copy.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${scheme.background};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.background};">
<tr><td align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:32px;line-height:1;"><a href="${escape(letter.siteUrl)}" style="color:${scheme.text};text-decoration:none;">Booksyde<span style="color:${scheme.highlight};">.</span></a></td></tr>
    <tr><td style="background:${scheme.surface};border:1px solid ${scheme.border};border-top:4px solid ${scheme.primary};border-radius:8px;padding:36px 24px 28px;font-family:${SANS};color:${scheme.text};">
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${scheme.accent};">Booksyde for Authors</p>
      <h1 style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:38px;line-height:1.05;">${escape(copy.headline[0])} <em style="color:${scheme.accent};">${escape(copy.headline[1])}</em></h1>
      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">${escape(hello)}</p>
      <p style="margin:0 0 20px;font-size:16px;line-height:1.6;">${escape(copy.body)}</p>
      ${quote}
      <a href="${escape(letter.url)}" style="display:inline-block;background:${scheme.primary};color:${scheme.primaryText};border-radius:999px;padding:12px 24px;font-size:15px;font-weight:700;text-decoration:none;">${escape(copy.cta)}</a>
    </td></tr>
    <tr><td style="padding:16px 8px;font-family:${SANS};font-size:12px;line-height:1.6;color:${scheme.textMuted};">${escape(letter.why)}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
  const text = [hello, copy.body, letter.message ? `“${letter.message}”` : null, `${copy.cta}: ${letter.url}`].filter(Boolean).join("\n\n");
  return { subject: copy.subject, html, text };
}
