import { coverUrl, mixHex, palette } from '@booksyde/theme';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { DisplayFonts } from '@/constants/theme';
import { webUrl } from '@/lib/web-url';

/**
 * Covers come through the website's /api/cover, which keeps a copy on Vercel's
 * network: Open Library takes 1–2 seconds per cover, the copy a fraction of that.
 * Small covers ask Open Library for its medium size (180px wide, plenty for 60pt
 * on a 3x screen) rather than the large one.
 */
function cachedCover(url: string, width: number): string {
  const sized = width <= 60 ? url.replace(/^(https:\/\/covers\.openlibrary\.org\/b\/[a-z]+\/[^/]+)-L\.jpg$/, '$1-M.jpg') : url;
  return `${webUrl}/api/cover?url=${encodeURIComponent(sized)}`;
}

type BookCoverProps = {
  title: string;
  author: string;
  width: number;
  /** Full cover image URL (e.g. works.cover_url). */
  src?: string | null;
  /** Or an Open Library cover id. */
  coverId?: number | null;
  /** Cloth colour for the typeset fallback cover (e.g. works.cover_color). */
  color?: string | null;
};

/** A book cover in a clean frame: real cover art when we have it, a simple typeset cover when we don't. */
export function BookCover({ title, author, width, src, coverId, color }: BookCoverProps) {
  const original = src ?? (coverId ? coverUrl(coverId, width <= 60 ? 'M' : 'L') : null);
  const url = original ? cachedCover(original, width) : null;
  // A cover that won't load shows the typeset cover rather than an empty frame.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <View style={[styles.frame, { width }]}>
      {url && url !== failedUrl ? (
        <Image
          source={url}
          onError={() => setFailedUrl(url)}
          style={styles.image}
          contentFit="cover"
          transition={200}
          accessibilityLabel={`Cover of ${title} by ${author}`}
        />
      ) : (
        <View
          style={[styles.fallback, { backgroundColor: color ? mixHex(color, palette.ink, 0.35) : palette.green }]}
          accessibilityLabel={`${title} by ${author}`}
        >
          <View style={styles.fallbackBorder} />
          {/* Thumbnails are too small to set type on: just the cloth and the star. */}
          {width >= 64 ? (
            <Text numberOfLines={4} style={[styles.fallbackTitle, { fontSize: Math.max(14, width * 0.13) }]}>
              {title}
            </Text>
          ) : null}
          <Text style={styles.fallbackStar}>✦</Text>
          {author && width >= 96 ? (
            <Text numberOfLines={2} style={styles.fallbackAuthor}>
              {author.toUpperCase()}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    aspectRatio: 2 / 3,
    borderRadius: 3,
    backgroundColor: '#E4DACA',
    shadowColor: '#1F1B16',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  image: { flex: 1, borderRadius: 3 },
  fallback: { flex: 1, borderRadius: 3, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, overflow: 'hidden' },
  fallbackBorder: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    bottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(184,137,58,0.6)',
  },
  fallbackTitle: { color: palette.paper, fontFamily: DisplayFonts.regular, textAlign: 'center' },
  fallbackStar: { color: palette.gilt },
  fallbackAuthor: { color: 'rgba(250,246,238,0.8)', fontSize: 9, fontWeight: '700', letterSpacing: 1.5, textAlign: 'center' },
});
