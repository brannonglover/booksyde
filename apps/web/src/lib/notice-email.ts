import { colors } from "@booksyde/theme";

/*
 * One reader's news in one email: the books they asked about that are out
 * today, and, if they've asked for it, what's new from authors they follow.
 * Pure, like welcome-email.ts, and dressed the same way.
 */

export type NoticeLetterItem = {
  /** Asked for by hand, so it leads. */
  reminder: boolean;
  kicker: string;
  title: string;
  line: string;
  url: string;
};

export type NoticeLetter = { name: string | null; items: NoticeLetterItem[]; settingsUrl: string; unsubscribeUrl: string; siteUrl: string };

const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const SANS = "'Plus Jakarta Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const track = (url: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=email&utm_medium=notices`;

export function renderNotices({ name, items, settingsUrl, unsubscribeUrl, siteUrl }: NoticeLetter): { subject: string; html: string; text: string } {
  const scheme = colors.light;
  const reminders = items.filter((i) => i.reminder);
  const first = (reminders[0] ?? items[0]).title;
  const more = (reminders.length || items.length) - 1;
  // An update without a title leads with its text, which can run on.
  const short = first.length > 70 ? `${first.slice(0, 69).trimEnd()}…` : first;
  const subject = reminders.length
    ? `It’s the day: ${short}${more > 0 ? ` and ${more} more` : ""}`
    : `New from authors you follow: ${short}${more > 0 ? ` and ${more} more` : ""}`;
  const headline = reminders.length ? ["The wait’s over.", "Happy reading."] : ["News from", "your authors."];
  const hello = name ? `Hi ${name},` : "Hello,";
  const intro = reminders.length
    ? reminders.length < items.length
      ? "You asked us to tell you when this day came. There’s news from authors you follow, too."
      : "You asked us to tell you when this day came."
    : "Here’s what’s new from the authors you follow on Booksyde.";
  const why = "You’re getting this because of what you’ve asked to hear about on Booksyde.";

  const rows = items
    .map(
      (i) => `<tr><td style="padding:16px 0;border-top:1px solid ${scheme.border};">
        <p style="margin:0 0 4px;font-size:13px;color:${scheme.textMuted};">${escape(i.kicker)}</p>
        <a href="${escape(track(i.url))}" style="font-family:${SERIF};font-size:24px;line-height:1.15;color:${scheme.text};text-decoration:none;">${escape(i.title)}</a>
        ${i.line ? `<p style="margin:4px 0 0;font-size:15px;line-height:1.5;">${escape(i.line)}</p>` : ""}
      </td></tr>`,
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${scheme.background};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${scheme.background};">
<tr><td align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:32px;line-height:1;"><a href="${escape(track(siteUrl))}" style="color:${scheme.text};text-decoration:none;">Booksyde<span style="color:${scheme.highlight};">.</span></a></td></tr>
    <tr><td style="background:${scheme.surface};border:1px solid ${scheme.border};border-top:4px solid ${scheme.primary};border-radius:8px;padding:36px 24px 20px;font-family:${SANS};color:${scheme.text};">
      <h1 style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:38px;line-height:1.05;">${escape(headline[0])} <em style="color:${scheme.accent};">${escape(headline[1])}</em></h1>
      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">${escape(hello)}</p>
      <p style="margin:0 0 20px;font-size:16px;line-height:1.6;">${escape(intro)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${rows}
      </table>
    </td></tr>
    <tr><td style="padding:16px 8px;font-family:${SANS};font-size:12px;line-height:1.6;color:${scheme.textMuted};">${escape(why)} <a href="${escape(settingsUrl)}" style="color:${scheme.textMuted};">Choose what we send</a> or <a href="${escape(unsubscribeUrl)}" style="color:${scheme.textMuted};">unsubscribe</a>.</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
  const text = [
    hello,
    intro,
    ...items.map((i) => [i.kicker, i.title, i.line, track(i.url)].filter(Boolean).join("\n")),
    `${why}\nChoose what we send: ${settingsUrl}\nUnsubscribe: ${unsubscribeUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}
