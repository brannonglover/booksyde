import { colors, palette } from "@booksyde/theme";

/*
 * "Your hold came in": the one email a reader gets when a book they placed a
 * hold on (lib/holds.ts) reaches the catalogue. Pure, like welcome-email.ts,
 * and dressed the same way: vellum page, paper card, green top rule.
 */

export type HoldLetter = {
  /** What to call the reader, or null for a plain hello. */
  name: string | null;
  title: string;
  author: string | null;
  coverUrl: string | null;
  /** The book's page on Booksyde. */
  bookUrl: string;
  siteUrl: string;
};

const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const SANS = "'Plus Jakarta Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const track = (url: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=email&utm_medium=hold`;

export function renderHoldFilled(letter: HoldLetter): { subject: string; preheader: string; html: string; text: string } {
  const scheme = colors.light;
  const subject = `Your hold came in: ${letter.title}`;
  const preheader = "The book you asked us to find is on Booksyde now, waiting on your Want to read shelf.";
  const hello = letter.name ? `Hi ${letter.name},` : "Hello,";
  const book = track(letter.bookUrl);
  const home = track(letter.siteUrl);
  const byline = letter.author ? ` by ${letter.author}` : "";

  const cover = letter.coverUrl
    ? `<td width="96" valign="top" style="padding:0 18px 0 0;width:96px;"><img src="${escape(letter.coverUrl)}" width="96" alt="" style="display:block;width:96px;height:auto;border-radius:3px;"></td>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${scheme.background};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.background};">
<tr><td align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:32px;line-height:1;color:${scheme.text};"><a href="${escape(home)}" style="color:${scheme.text};text-decoration:none;">Booksyde<span style="color:${scheme.highlight};">.</span></a></td></tr>
    <tr><td style="background:${scheme.surface};border:1px solid ${scheme.border};border-top:4px solid ${scheme.primary};border-radius:8px;padding:36px 24px 28px;font-family:${SANS};color:${scheme.text};">
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${scheme.accent};">Your hold came in</p>
      <h1 style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:38px;line-height:1.05;color:${scheme.text};">We found it. <em style="color:${scheme.accent};">It’s on the shelf.</em></h1>
      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">${escape(hello)}</p>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">You asked us to keep an eye out for a book we didn’t have yet. It’s on Booksyde now, and we’ve put it on your Want to read shelf so it’s there when you are.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.surfaceRaised};border:1px solid ${scheme.border};border-radius:10px;">
        <tr><td style="padding:18px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            ${cover}
            <td valign="top" style="font-family:${SANS};color:${scheme.text};">
              <p style="margin:0 0 6px;font-family:${SERIF};font-size:26px;line-height:1.1;color:${scheme.text};">${escape(letter.title)}</p>
              ${letter.author ? `<p style="margin:0 0 14px;font-size:14px;color:${scheme.textMuted};">by ${escape(letter.author)}</p>` : ""}
              <a href="${escape(book)}" style="font-size:14px;font-weight:700;color:${scheme.primary};text-decoration:none;">Open the book &rarr;</a>
            </td>
          </tr></table>
        </td></tr>
      </table>
      <p style="margin:24px 0 4px;font-size:16px;line-height:1.6;">Happy reading,</p>
      <p style="margin:0 0 4px;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.3;color:${scheme.accent};">The Booksyde team</p>
      <hr style="border:0;border-top:1px solid ${scheme.border};margin:28px 0 18px;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:${scheme.textMuted};">You’re getting this because you placed a hold on this book on Booksyde. We only write once per hold. Questions? <a href="mailto:support@booksyde.co" style="color:${palette.inkBlue};">Just reply</a>.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    "YOUR HOLD CAME IN",
    "We found it. It's on the shelf.",
    "",
    hello,
    "",
    "You asked us to keep an eye out for a book we didn't have yet. It's on Booksyde now, and we've put it on your Want to read shelf so it's there when you are.",
    "",
    `${letter.title}${byline}`,
    book,
    "",
    "Happy reading,",
    "The Booksyde team",
    "",
    "--",
    "You're getting this because you placed a hold on this book on Booksyde. We only write once per hold.",
  ].join("\n");

  return { subject, preheader, html, text };
}
