import { ExternalLink } from '@/components/external-link';
import { Text } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import { webUrl } from '@/lib/web-url';

const site = webUrl as `https://${string}`;

/**
 * What joining agrees to. On sign-in too: Apple and Google make an account there if
 * there isn't one. Mirrors apps/web/src/app/(auth)/agree-to-terms.tsx.
 */
export function AgreeToTerms({ doing }: { doing: 'joining' | 'continuing' }) {
  const theme = useTheme();
  const link = { color: theme.accent, fontWeight: '700' } as const;
  return (
    <Text style={{ color: theme.textSecondary, textAlign: 'center', fontSize: 14, lineHeight: 21 }}>
      By {doing}, you agree to our{' '}
      <ExternalLink href={`${site}/terms`} style={link}>
        terms and house rules
      </ExternalLink>{' '}
      and{' '}
      <ExternalLink href={`${site}/privacy`} style={link}>
        privacy policy
      </ExternalLink>
      .
    </Text>
  );
}
