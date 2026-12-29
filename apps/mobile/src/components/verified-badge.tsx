import Svg, { Path } from 'react-native-svg';
import { palette } from '@booksyde/theme';
import { View } from 'react-native';

/** The verified author's mark, as on the web (apps/web/src/components/verified-badge.tsx). Sits inside a line of text or beside it. */
export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="Verified author" style={{ width: size * 1.3, height: size, alignItems: 'flex-end' }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          fill={palette.gilt}
          d="M12 1.5l2.6 2 3.2-.3 1.2 3 2.8 1.6-.7 3.2 1 3-2.5 2.1-.7 3.2-3.2.4L13.4 22 12 21.4l-1.4.6-2.3-2.3-3.2-.4-.7-3.2L1.9 14l1-3-.7-3.2L5 6.2l1.2-3 3.2.3z"
        />
        <Path d="M7.6 12.2l3 3 5.8-6" fill="none" stroke="#FFFDF6" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
