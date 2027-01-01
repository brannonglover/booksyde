import { z } from "zod";

/*
 * What authors type when they claim their page and look after it. The database
 * checks the same limits (see the author_studio migration); these say what's
 * wrong in words.
 */

/** A web address as typed ("example.com" is fine), tidied; null when blank. */
export function webAddress({ httpsOnly, max = 250 }: { httpsOnly: boolean; max?: number }) {
  return z
    .string()
    .trim()
    .nullish()
    .transform((raw, ctx) => {
      if (!raw) return null;
      const typed = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
      let url: URL | null = null;
      try {
        url = new URL(httpsOnly ? typed.replace(/^http:/i, "https:") : typed);
      } catch {
        // Not an address: reported below.
      }
      if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes(".") || url.username || url.href.length > max) {
        ctx.addIssue({ code: "custom", message: "That doesn’t look like a web address." });
        return z.NEVER;
      }
      return url.href.replace(/[<>"\s]/g, encodeURIComponent);
    });
}

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    // Browsers send a textarea's line breaks as \r\n, which paragraph splitting wouldn't recognise.
    .transform((v) => v.replace(/\r\n?/g, "\n"))
    .pipe(z.string().max(max, `Keep it under ${max.toLocaleString("en-US")} characters.`))
    .nullish()
    .transform((v) => v || null);

export const authorClaimSchema = z
  .object({
    /** The author they are; null when asking us to add one. */
    authorId: z.uuid().nullish().transform((v) => v ?? null),
    name: optionalText(120),
    website: webAddress({ httpsOnly: false }),
    publisher: webAddress({ httpsOnly: false }),
    email: z
      .union([z.literal(""), z.email("That email address doesn’t look right.")])
      .nullish()
      .transform((v) => v || null),
    social: webAddress({ httpsOnly: false }),
    books: optionalText(1000),
    details: optionalText(2000),
    /** They'd like to be a Founding Author. */
    founding: z.boolean().default(false),
  })
  .refine((c) => c.authorId || (c.name && c.name.length >= 2), { message: "What name do you write under?", path: ["name"] })
  .refine((c) => c.website || c.publisher || c.email || c.social || c.details, {
    message: "Give us at least one thing to check: a website, a publisher page, an email or a social profile.",
    path: ["website"],
  });

export type AuthorClaimInput = z.input<typeof authorClaimSchema>;
export type AuthorClaim = z.output<typeof authorClaimSchema>;

/** The social links a page can carry, in the order they're shown. `at` turns a bare handle into a link. */
export const AUTHOR_SOCIALS = [
  { key: "instagram", label: "Instagram", hosts: ["instagram.com"], at: "https://www.instagram.com/" },
  { key: "tiktok", label: "TikTok", hosts: ["tiktok.com"], at: "https://www.tiktok.com/@" },
  { key: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com"], at: "https://www.facebook.com/" },
  { key: "threads", label: "Threads", hosts: ["threads.net", "threads.com"], at: "https://www.threads.com/@" },
  { key: "bluesky", label: "Bluesky", hosts: ["bsky.app"], at: "https://bsky.app/profile/" },
  { key: "x", label: "X", hosts: ["x.com", "twitter.com"], at: "https://x.com/" },
  { key: "youtube", label: "YouTube", hosts: ["youtube.com", "youtu.be"], at: "https://www.youtube.com/@" },
] as const;

export type AuthorSocial = (typeof AUTHOR_SOCIALS)[number]["key"];

/** "@name", "name" or the profile's address, as a link to that site; null when blank. */
function socialLink({ label, hosts, at }: (typeof AUTHOR_SOCIALS)[number]) {
  return z
    .string()
    .trim()
    .max(250)
    .nullish()
    .transform((raw, ctx) => {
      if (!raw) return null;
      if (/^@?[\w.-]+$/.test(raw) && !hosts.some((h) => raw.toLowerCase() === h)) return at + raw.replace(/^@/, "");
      const parsed = webAddress({ httpsOnly: true }).safeParse(raw);
      const host = parsed.success && parsed.data ? new URL(parsed.data).hostname : "";
      if (!parsed.success || !hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
        ctx.addIssue({ code: "custom", message: `Your ${label} name, or a link to your page there.` });
        return z.NEVER;
      }
      return parsed.data;
    });
}

export const authorProfileSchema = z.object({
  bio: optionalText(5000),
  website_url: webAddress({ httpsOnly: true }),
  newsletter_url: webAddress({ httpsOnly: true }),
  featured_work_id: z
    .union([z.literal(""), z.uuid()])
    .nullish()
    .transform((v) => v || null),
  instagram: socialLink(AUTHOR_SOCIALS[0]),
  tiktok: socialLink(AUTHOR_SOCIALS[1]),
  facebook: socialLink(AUTHOR_SOCIALS[2]),
  threads: socialLink(AUTHOR_SOCIALS[3]),
  bluesky: socialLink(AUTHOR_SOCIALS[4]),
  x: socialLink(AUTHOR_SOCIALS[5]),
  youtube: socialLink(AUTHOR_SOCIALS[6]),
});

export type AuthorProfileInput = z.input<typeof authorProfileSchema>;
export type AuthorProfileUpdate = z.output<typeof authorProfileSchema>;
