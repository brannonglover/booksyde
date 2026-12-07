import { christmas, colors, palette, seasonColors, seasonOn, thanksgiving } from "@booksyde/theme";

/*
 * The welcome letter a reader gets once, right after joining: as HTML and
 * plain text. Pure (no database, no secrets), so the send and the dev
 * preview (/dev/welcome) draw exactly the same thing.
 *
 * Dressed like the monthly letter (monthly-picks-email.ts): vellum page,
 * paper card with a green top rule, Instrument Serif over Plus Jakarta Sans,
 * the season's colours when there is one. Replies go to support, so "just
 * reply" really works.
 */

export type WelcomeLetter = {
  /** What to call the reader, or null for a plain hello. */
  name: string | null;
  siteUrl: string;
  supportEmail: string;
  /** Picks the season's dressing; defaults to now. */
  date?: Date;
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

const track = (url: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=email&utm_medium=welcome`;

/** The three first steps, each a link. */
function steps(siteUrl: string) {
  return [
    {
      title: "Shelve a few books you’ve loved",
      body: "Search for favourites old and new and add them to your shelves. The more we know about what you love, the better our ideas for what to read next.",
      cta: "Find a book",
      url: track(`${siteUrl}/search`),
    },
    {
      title: "Bring your Goodreads library",
      body: "Already keep track somewhere else? Export from Goodreads and bring every shelf, rating and review along in a minute or two.",
      cta: "Import from Goodreads",
      url: track(`${siteUrl}/settings/import`),
    },
    {
      title: "Wander for your next read",
      body: "Browse by mood, trope and pace, or see what other Booksyde readers can’t put down.",
      cta: "Discover books",
      url: track(`${siteUrl}/discover`),
    },
  ];
}

export function renderWelcome(letter: WelcomeLetter): { subject: string; preheader: string; html: string; text: string } {
  const season = seasonOn(letter.date ?? new Date());
  const scheme = { ...colors.light, ...(season ? seasonColors[season].light : {}) };
  const stop = season === "thanksgiving" ? thanksgiving.rust : scheme.highlight;
  const greeting = season === "christmas" ? christmas.greeting : season === "thanksgiving" ? thanksgiving.greeting : "Happy reading.";

  const subject = letter.name ? `Welcome to Booksyde, ${letter.name}` : "Welcome to Booksyde";
  const preheader = "We’re so glad you’re here. A few good places to start, and how to reach us.";
  const hello = letter.name ? `Hi ${letter.name},` : "Hello,";
  const home = track(letter.siteUrl);
  const support = `${letter.siteUrl}/support`;
  const list = steps(letter.siteUrl);

  const step = (s: (typeof list)[number], i: number) => `
<tr><td style="padding:0 0 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.surfaceRaised};border:1px solid ${scheme.border};border-radius:10px;">
    <tr>
      <td width="44" valign="top" style="padding:18px 0 18px 18px;width:44px;font-family:${SERIF};font-size:30px;line-height:1;color:${scheme.accent};">${i + 1}</td>
      <td valign="top" style="padding:18px 18px 18px 8px;font-family:${SANS};color:${scheme.text};">
        <p style="margin:0 0 6px;font-family:${SERIF};font-size:22px;line-height:1.15;color:${scheme.text};">${escape(s.title)}</p>
        <p style="margin:0 0 10px;font-size:14px;line-height:1.55;color:${scheme.text};">${escape(s.body)}</p>
        <a href="${escape(s.url)}" style="font-size:14px;font-weight:700;color:${scheme.primary};text-decoration:none;">${escape(s.cta)} &rarr;</a>
      </td>
    </tr>
  </table>
</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @media only screen and (max-width: 480px) {
    .bk-outer { padding: 24px 8px !important; }
    .bk-card { padding: 28px 16px 20px !important; }
    .bk-title { font-size: 34px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${scheme.background};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.background};">
<tr><td class="bk-outer" align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:32px;line-height:1;color:${scheme.text};"><a href="${escape(home)}" style="color:${scheme.text};text-decoration:none;">Booksyde<span style="color:${stop};">.</span></a></td></tr>
    <tr><td class="bk-card" style="background:${scheme.surface};border:1px solid ${scheme.border};border-top:4px solid ${scheme.primary};border-radius:8px;padding:36px 24px 24px;font-family:${SANS};color:${scheme.text};">
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${scheme.accent};">Welcome to Booksyde</p>
      <h1 class="bk-title" style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:40px;line-height:1.05;color:${scheme.text};">Pull up a chair. <em style="color:${scheme.accent};">We saved you a seat.</em></h1>
      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">${escape(hello)}</p>
      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">We’re so glad you’re here. Booksyde is a home for your reading life: the books that made you who you are, the one on your nightstand right now, and the teetering stack you’re dreaming about. It’s yours to arrange however you like.</p>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">If you’re not sure where to begin, here are a few good places to start.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${list.map(step).join("")}
      </table>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 0;background:${palette.giltSoft};border-radius:10px;">
        <tr><td style="padding:20px 22px;font-family:${SANS};color:${scheme.text};">
          <p style="margin:0 0 8px;font-family:${SERIF};font-size:24px;line-height:1.15;color:${scheme.text};">We’re here if you need us</p>
          <p style="margin:0 0 10px;font-size:15px;line-height:1.6;">Booksyde is still young, and you’re helping shape it. If something doesn’t work the way you expect, a book is missing, or you just have an idea, please tell us. Simply reply to this email or write to <a href="mailto:${escape(letter.supportEmail)}" style="color:${palette.inkBlue};font-weight:700;">${escape(letter.supportEmail)}</a>. A real person reads every note, and we’ll get back to you.</p>
          <p style="margin:0;font-size:14px;line-height:1.6;"><a href="${escape(support)}" style="color:${palette.inkBlue};">Visit the help page</a></p>
        </td></tr>
      </table>

      <p style="margin:28px 0 4px;font-size:16px;line-height:1.6;">Happy reading, and welcome aboard.</p>
      <p style="margin:0 0 24px;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.3;color:${scheme.accent};">The Booksyde team</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background:${scheme.primary};">
        <a href="${escape(home)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;color:${scheme.primaryText};text-decoration:none;border-radius:999px;">Open Booksyde</a>
      </td></tr></table>
      <hr style="border:0;border-top:1px solid ${scheme.border};margin:32px 0 18px;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:${scheme.textMuted};">You’re getting this one-time note because you just joined Booksyde. If that wasn’t you, reply and let us know.</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 8px 0;font-family:${SERIF};font-style:italic;font-size:16px;line-height:1.4;color:${scheme.textMuted};">${escape(greeting)}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    "WELCOME TO BOOKSYDE",
    "Pull up a chair. We saved you a seat.",
    "",
    hello,
    "",
    "We're so glad you're here. Booksyde is a home for your reading life: the books that made you who you are, the one on your nightstand right now, and the teetering stack you're dreaming about. It's yours to arrange however you like.",
    "",
    "If you're not sure where to begin, here are a few good places to start:",
    "",
    ...list.flatMap((s, i) => [`${i + 1}. ${s.title.replace(/’/g, "'")}`, `   ${s.body.replace(/’/g, "'")}`, `   ${s.url}`, ""]),
    "WE'RE HERE IF YOU NEED US",
    `Booksyde is still young, and you're helping shape it. If something doesn't work the way you expect, a book is missing, or you just have an idea, please tell us. Simply reply to this email or write to ${letter.supportEmail}. A real person reads every note, and we'll get back to you.`,
    `Help page: ${support}`,
    "",
    "Happy reading, and welcome aboard.",
    "The Booksyde team",
    "",
    "--",
    "You're getting this one-time note because you just joined Booksyde. If that wasn't you, reply and let us know.",
  ].join("\n");

  return { subject, preheader, html, text };
}
