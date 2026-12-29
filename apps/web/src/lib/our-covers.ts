/**
 * Whether a cover is in our own storage: one an author sent us. Those are small
 * already, and next/image refuses hosts it isn't told about, so show them as they are.
 */
export const isOurCover = (url: string) => /\/storage\/v1\/object\/public\/(catalog-covers|author-media)\//.test(url);
