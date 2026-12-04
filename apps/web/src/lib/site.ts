/** The canonical public address: what search engines should index and link to. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.booksyde.co").replace(/\/$/, "");

/** Where readers write for help: shown on /support and /privacy (the App Store's Support and Privacy URLs). */
export const SUPPORT_EMAIL = "support@booksyde.co";

/** Only production gets indexed; previews and local dev tell crawlers to stay out. */
export const isProduction = process.env.VERCEL_ENV === "production";

/** Booksyde's App Store ID: drives Safari's Smart App Banner and the store link. */
export const APP_STORE_ID = "6836997728";

/** Booksyde on the App Store. Ads link to /app instead, which counts the visit and comes here. */
export const APP_STORE_URL = `https://apps.apple.com/app/booksyde/id${APP_STORE_ID}`;
