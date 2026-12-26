import { christmas, colors, newYear, palette, seasonColors, seasonCopy, seasonOn, thanksgiving } from "@booksyde/theme";

/*
 * A one-off note to every reader (a service notice, say), as HTML and plain
 * text. Pure (no database, no secrets). Dressed like the welcome and monthly
 * letters: vellum page, paper card with a green top rule, Instrument Serif
 * over Plus Jakarta Sans, the season's colours when there is one.
 *
 * The words live in a content file (scripts/announcements/*.ts) and the send
 * is scripts/send-announcement.mts.
 */

export type Announcement = {
  /** Used in idempotency keys and UTM tags, e.g. "2026-12-site-slowdown". Never reuse one. */
  slug: string;
  subject: string;
  preheader: string;
  /** The small capitals line above the title. */
  eyebrow: string;
  /** The big serif title, then its italic second half. */
  title: string;
  titleEmphasis?: string;
  /** The body, one entry per paragraph, after the greeting. */
  paragraphs: string[];
  signOff: string;
  /** Why the reader got this, at the foot. */
  footer: string;
  cta?: { label: string; path: string };
  /**
   * Dress it as a feature launch: a ribbon-wrapped hero, a mock-up of the
   * feature and its highlights, in the season's colours. Leave out for a
   * plain note.
   */
  launch?: Launch;
};

export type Launch = {
  /** The pill over the hero, e.g. "Just unwrapped". */
  badge: string;
  /** A paragraph between the hero and the mock-up. */
  intro: string;
  /** A small drawing of the feature as readers will see it. */
  showcase: { heading: string; stars: number; words: string; note: string; spoilerLabel: string };
  /** Two to four highlights, numbered. */
  highlights: { title: string; body: string }[];
};

export type AnnouncementLetter = {
  /** What to call the reader, or null for a plain hello. */
  name: string | null;
  siteUrl: string;
  supportEmail: string;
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

/** Escapes, then links the support address wherever it appears. */
function paragraphHtml(text: string, supportEmail: string): string {
  const safe = escape(text);
  const address = escape(supportEmail);
  return safe.split(address).join(`<a href="mailto:${address}" style="color:${palette.inkBlue};font-weight:700;">${address}</a>`);
}

const plain = (s: string) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');

export function renderAnnouncement(note: Announcement, letter: AnnouncementLetter) {
  const season = seasonOn(letter.date ?? new Date());
  const scheme = { ...colors.light, ...(season ? seasonColors[season].light : {}) };
  const stop = season === "thanksgiving" ? thanksgiving.rust : scheme.highlight;
  const greeting = season ? seasonCopy[season].greeting : "Happy reading.";

  const track = (path: string) => {
    const url = `${letter.siteUrl}${path}`;
    return `${url}${url.includes("?") ? "&" : "?"}utm_source=email&utm_medium=announcement&utm_campaign=${encodeURIComponent(note.slug)}`;
  };
  const home = track("/");
  const hello = letter.name ? `Hi ${letter.name},` : "Hello,";
  const cta = note.cta ? { label: note.cta.label, url: track(note.cta.path) } : null;

  const launch = note.launch;
  // The ribbon: holly red at Christmas, harvest rust at Thanksgiving, midnight blue at New Year, oxblood otherwise.
  const ribbon = season === "christmas" ? christmas.ribbon : season === "thanksgiving" ? thanksgiving.rust : season === "newyear" ? newYear.midnight : palette.oxblood;
  const gilt = palette.gilt;
  const cream = palette.cream;

  const starRow = (count: number, size: number, dim: string) =>
    [1, 2, 3, 4, 5]
      .map((n) => `<span style="color:${count >= n ? gilt : dim};">★</span>`)
      .join("")
      .replace(/^/, `<span style="font-size:${size}px;line-height:1;letter-spacing:2px;font-family:Arial,sans-serif;">`) + "</span>";

  const hero = launch
    ? `<tr><td style="background:${ribbon};height:6px;line-height:6px;font-size:0;border-radius:8px 8px 0 0;">&nbsp;</td></tr>
    <tr><td style="background:${gilt};height:2px;line-height:2px;font-size:0;">&nbsp;</td></tr>
    <tr><td class="bk-hero" align="center" style="background:${scheme.primary};padding:36px 24px 34px;font-family:${SANS};color:${cream};">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${ribbon};border-radius:999px;padding:6px 16px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${cream};">${escape(launch.badge)}</td></tr></table>
      <p style="margin:22px 0 14px;">${starRow(5, 30, gilt)}</p>
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${gilt};">${escape(note.eyebrow)}</p>
      <h1 class="bk-title" style="margin:0;font-family:${SERIF};font-weight:400;font-size:46px;line-height:1.02;color:${cream};">${escape(note.title)}${note.titleEmphasis ? ` <em style="color:${gilt};white-space:nowrap;">${escape(note.titleEmphasis)}</em>` : ""}</h1>
    </td></tr>
    <tr><td style="background:${gilt};height:2px;line-height:2px;font-size:0;">&nbsp;</td></tr>`
    : "";

  const showcase = launch
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 26px;"><tr><td style="background:${scheme.background};border-radius:12px;padding:18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${scheme.surfaceRaised};border:1px solid ${scheme.border};border-radius:14px;padding:16px 18px;">
          <p style="margin:0 0 6px;font-size:14px;font-weight:700;">${escape(launch.showcase.heading)}</p>
          <p style="margin:0 0 14px;">${starRow(launch.showcase.stars, 26, scheme.border)}<span style="font-size:14px;color:${scheme.textMuted};padding-left:10px;vertical-align:4px;">${escape(launch.showcase.words)}</span></p>
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${scheme.textMuted};">A note in the margins</p>
          <p style="margin:0 0 16px;font-family:${SERIF};font-style:italic;font-size:21px;line-height:1.35;color:${scheme.text};">“${escape(launch.showcase.note)}”</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="background:${scheme.surface};border:1px dashed ${scheme.border};border-radius:10px;padding:14px;">
            <span style="display:inline-block;border:1px solid ${scheme.border};background:${scheme.surfaceRaised};border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;color:${scheme.text};">${escape(launch.showcase.spoilerLabel)}</span>
          </td></tr></table>
        </td></tr></table>
      </td></tr></table>`
    : "";

  const highlights = launch
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;">${launch.highlights
        .map(
          (h, i) => `<tr><td valign="top" width="44" style="padding:0 0 18px;"><div style="width:32px;height:32px;line-height:32px;border-radius:999px;background:${scheme.primary};color:${gilt};font-family:${SERIF};font-size:20px;text-align:center;">${i + 1}</div></td>
          <td valign="top" style="padding:3px 0 18px;"><p style="margin:0 0 4px;font-size:17px;font-weight:700;line-height:1.3;">${escape(h.title)}</p><p style="margin:0;font-size:15px;line-height:1.55;color:${scheme.textMuted};">${paragraphHtml(h.body, letter.supportEmail)}</p></td></tr>`,
        )
        .join("")}</table>`
    : "";

  const p = (text: string) =>
    `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;">${paragraphHtml(text, letter.supportEmail)}</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(note.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @media only screen and (max-width: 480px) {
    .bk-outer { padding: 24px 8px !important; }
    .bk-card { padding: 28px 16px 20px !important; }
    .bk-title { font-size: 34px !important; }
    .bk-hero { padding: 28px 16px 26px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${scheme.background};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(note.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.background};">
<tr><td class="bk-outer" align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:32px;line-height:1;color:${scheme.text};"><a href="${escape(home)}" style="color:${scheme.text};text-decoration:none;">Booksyde<span style="color:${stop};">.</span></a></td></tr>
    ${hero}
    <tr><td class="bk-card" style="background:${scheme.surface};border:1px solid ${scheme.border};${launch ? "border-top:0;border-radius:0 0 8px 8px;padding:32px 24px 24px;" : `border-top:4px solid ${scheme.primary};border-radius:8px;padding:36px 24px 24px;`}font-family:${SANS};color:${scheme.text};">
      ${
        launch
          ? ""
          : `<p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${scheme.accent};">${escape(note.eyebrow)}</p>
      <h1 class="bk-title" style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:40px;line-height:1.05;color:${scheme.text};">${escape(note.title)}${note.titleEmphasis ? ` <em style="color:${scheme.accent};">${escape(note.titleEmphasis)}</em>` : ""}</h1>`
      }
      ${p(hello)}
      ${launch ? `${p(launch.intro)}\n      ${showcase}\n      ${highlights}` : ""}
      ${note.paragraphs.map(p).join("\n      ")}
      <p style="margin:28px 0 4px;font-size:16px;line-height:1.6;">${escape(note.signOff)}</p>
      <p style="margin:0 0 24px;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.3;color:${scheme.accent};">The Booksyde team</p>
      ${
        cta
          ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background:${scheme.primary};">
        <a href="${escape(cta.url)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;color:${scheme.primaryText};text-decoration:none;border-radius:999px;">${escape(cta.label)}</a>
      </td></tr></table>`
          : ""
      }
      <hr style="border:0;border-top:1px solid ${scheme.border};margin:32px 0 18px;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:${scheme.textMuted};">${escape(note.footer)}</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 8px 0;font-family:${SERIF};font-style:italic;font-size:16px;line-height:1.4;color:${scheme.textMuted};">${escape(greeting)}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    note.eyebrow.toUpperCase(),
    plain([note.title, note.titleEmphasis].filter(Boolean).join(" ")),
    "",
    hello,
    "",
    ...(launch
      ? [plain(launch.intro), "", ...launch.highlights.flatMap((h, i) => [`${i + 1}. ${plain(h.title)}`, `   ${plain(h.body)}`, ""])]
      : []),
    ...note.paragraphs.flatMap((para) => [plain(para), ""]),
    plain(note.signOff),
    "The Booksyde team",
    ...(cta ? ["", `${plain(cta.label)}: ${cta.url}`] : []),
    "",
    "--",
    plain(note.footer),
  ].join("\n");

  return { subject: note.subject, preheader: note.preheader, html, text };
}
