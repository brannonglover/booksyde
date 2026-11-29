/** The canonical public address: what search engines should index and link to. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.booksyde.co").replace(/\/$/, "");

/** Where readers write for help: shown on /support and /privacy (the App Store's Support and Privacy URLs). */
export const SUPPORT_EMAIL = "support@booksyde.co";

/** Only production gets indexed; previews and local dev tell crawlers to stay out. */
export const isProduction = process.env.VERCEL_ENV === "production";
