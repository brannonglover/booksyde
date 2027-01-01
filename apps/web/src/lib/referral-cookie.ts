/**
 * Remembers whose link brought a visitor here, in case they join: the author's
 * address, as it was in the link. Set by components/promo-visit.tsx, read once
 * at sign-up by lib/referral.ts. The latest link wins. Described in /privacy.
 */
export const REFERRAL_COOKIE = "booksyde_from";
export const REFERRAL_DAYS = 30;
/** A readable address or an id: nothing else is worth keeping. */
export const REFERRAL_VALUE = /^[a-z0-9-]{1,80}$/i;
