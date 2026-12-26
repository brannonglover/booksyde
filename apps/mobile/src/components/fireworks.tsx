import { burstArt, burstTransform, fireworksArt } from '@booksyde/theme';
import { type StyleProp, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

const burstPath = burstArt.long + burstArt.short + burstArt.sparks;

/** A single firework in `color`, `size` points square. Same art as the web (apps/web/src/components/fireworks.tsx). */
export function FireworkBurst({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={burstArt.viewBox}>
      <Path d={burstPath} stroke={color} strokeWidth={burstArt.strokeWidth} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/**
 * Fireworks and confetti across the screen (fireworksArt in @booksyde/theme,
 * as on the web). Takes its own height, so lay it out where nothing else sits.
 */
export function FireworksStrip({ style }: { style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const a = fireworksArt;
  const tiles = Math.ceil(width / a.width) + 1;
  const offset = (width - tiles * a.width) / 2;
  return (
    <View pointerEvents="none" style={[{ height: a.height, overflow: 'hidden' }, style]}>
      <Svg width={tiles * a.width} height={a.height} viewBox={`0 0 ${tiles * a.width} ${a.height}`} style={{ marginLeft: offset }}>
        {Array.from({ length: tiles }, (_, i) => (
          <G key={i} transform={`translate(${i * a.width} 0)`}>
            {a.bursts.map((b) => (
              <G key={b.x} transform={burstTransform(b)}>
                <Path d={burstPath} stroke={b.color} strokeWidth={burstArt.strokeWidth} strokeLinecap="round" fill="none" />
              </G>
            ))}
            {a.confetti.map((c) => (
              <Circle key={c.cx} cx={c.cx} cy={c.cy} r={c.r} fill={c.color} />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
}
