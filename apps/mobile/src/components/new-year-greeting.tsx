import { burstArt, GREETING_STORAGE_KEY, type GreetingBurst, greetingYear, newYearGreeting as show, previewGreetingYear } from '@booksyde/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/text';
import { Wordmark } from '@/components/wordmark';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';

/** Let the splash screen lift first (splash-overlay.tsx), so the app is seen underneath. */
const StartDelay = 1000;

/** EXPO_PUBLIC_SEASON=newyear plays it at every launch in development, for previewing (see use-season.ts). */
const preview = __DEV__ && process.env.EXPO_PUBLIC_SEASON === 'newyear';

/** The year to greet, if this device hasn't been greeted yet; remembers that it now has. */
async function claimGreeting(): Promise<number | null> {
  if (preview) return previewGreetingYear();
  const year = greetingYear();
  if (year === null) return null;
  try {
    if ((await AsyncStorage.getItem(GREETING_STORAGE_KEY)) === String(year)) return null;
    await AsyncStorage.setItem(GREETING_STORAGE_KEY, String(year));
    return year;
  } catch {
    // We couldn't remember it: better no greeting than one at every launch.
    return null;
  }
}

/**
 * Happy New Year: a few seconds of fireworks over the app, the first time it's
 * opened from 1 to 7 January. The same show as the web's (greeting.ts in
 * @booksyde/theme). A tap ends it early; with Reduce Motion on it's a still
 * picture that fades in and out.
 */
export function NewYearGreeting() {
  const [year, setYear] = useState<number | null>(null);

  // At launch, and when the app comes back from the background: it may have been open since December.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let played = false;
    const check = () => {
      if (busy || played || AppState.currentState === 'background') return;
      busy = true;
      timer = setTimeout(async () => {
        const next = await claimGreeting();
        busy = false;
        if (next === null) return;
        played = preview;
        setYear(next);
      }, StartDelay);
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return year === null ? null : <Show year={year} onDone={() => setYear(null)} />;
}

function Show({ year, onDone }: { year: number; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  // One clock, in ms, that the sky, words and every firework read.
  const clock = useSharedValue(0);
  const leaving = useSharedValue(0);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Happy New Year from Booksyde');
    clock.set(
      // Reduce Motion would skip a timing straight to its end; the clock only drives fades then, so keep it running.
      withTiming(show.duration, { duration: show.duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onDone);
      }),
    );
    // Once per showing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = () => {
    leaving.set(
      withTiming(1, { duration: 250, reduceMotion: ReduceMotion.Never }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onDone);
      }),
    );
  };

  const sky = useAnimatedStyle(() => ({
    opacity:
      (1 - leaving.get()) *
      interpolate(clock.get(), [0, show.fadeIn, show.duration - show.fadeOut, show.duration], [0, 1, 1, 0], Extrapolation.CLAMP),
  }));
  const words = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const t = Easing.out(Easing.cubic)(interpolate(clock.get(), [250, 1150], [0, 1], Extrapolation.CLAMP));
    return { opacity: t, transform: [{ translateY: (1 - t) * 16 }, { scale: 0.96 + t * 0.04 }] };
  });

  return (
    <Animated.View style={[styles.sky, sky]} accessibilityViewIsModal>
      <Pressable style={styles.fill} onPress={leave} accessibilityLabel={`Happy New Year ${year} from Booksyde`} accessibilityHint="Closes the greeting">
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {show.bursts.map((b) => (
            <Firework key={b.at} burst={b} clock={clock} still={reduceMotion} />
          ))}
        </View>
        <Animated.View style={[styles.words, words]}>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.year}>
            {year}
          </Text>
          <Text maxFontSizeMultiplier={DisplayMaxScale} style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
            Happy <Text style={styles.accent}>New Year</Text>
          </Text>
          <View style={styles.from}>
            <Text allowFontScaling={false} style={styles.fromLabel}>
              from
            </Text>
            <Wordmark size={28} ink={{ text: show.text, highlight: show.gold }} />
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const burstPath = burstArt.long + burstArt.short + burstArt.sparks;

/** A rocket climbing to its spot, then the burst opening and dying away there. */
function Firework({ burst: b, clock, still }: { burst: GreetingBurst; clock: SharedValue<number>; still: boolean }) {
  const { width, height } = useWindowDimensions();
  const size = (Math.min(width, height) * b.size) / 100;
  const climb = height * 0.45;

  const rocket = useAnimatedStyle(() => {
    const t = (clock.get() - (b.at - show.flight)) / show.flight;
    if (still || t <= 0 || t >= 1) return { opacity: 0 };
    return {
      opacity: interpolate(t, [0, 0.3, 1], [0, 0.9, 0.2]),
      transform: [{ translateY: (1 - Easing.out(Easing.quad)(t)) * climb }],
    };
  });
  const open = useAnimatedStyle(() => {
    if (still) return { opacity: 0.7 };
    const t = (clock.get() - b.at) / show.burn;
    if (t <= 0 || t >= 1) return { opacity: 0 };
    const spread = Easing.out(Easing.cubic)(Math.min(t / 0.5, 1));
    return {
      opacity: interpolate(t, [0, 0.1, 0.5, 1], [0, 1, 1, 0]),
      transform: [{ translateY: Math.max(0, t - 0.5) * size * 0.1 }, { scale: 0.05 + spread * 0.95 }],
    };
  });

  return (
    <View style={{ position: 'absolute', left: `${b.x}%`, top: `${b.y}%` }}>
      <Animated.View style={[styles.rocket, { backgroundColor: b.color }, rocket]} />
      <Animated.View style={[{ position: 'absolute', left: -size / 2, top: -size / 2 }, open]}>
        <Svg width={size} height={size} viewBox={burstArt.viewBox} style={{ transform: [{ rotate: `${b.rotate}deg` }] }}>
          <Path d={burstPath} stroke={b.color} strokeWidth={burstArt.strokeWidth * show.stroke} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Under the splash's copy (1000), over everything else.
  sky: { ...StyleSheet.absoluteFill, backgroundColor: show.sky, zIndex: 900 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', paddingHorizontal: 24 },
  year: { fontFamily: DisplayFonts.regular, fontSize: 22, letterSpacing: 7, marginRight: -7, color: show.gold },
  title: { fontFamily: DisplayFonts.regular, fontSize: 56, lineHeight: 64, marginTop: 6, color: show.text },
  accent: { fontFamily: DisplayFonts.italic, color: show.gold },
  from: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 18 },
  fromLabel: { fontFamily: DisplayFonts.regular, fontSize: 24, color: show.text },
  rocket: { position: 'absolute', left: -1.5, width: 3, height: 16, borderRadius: 2 },
});
