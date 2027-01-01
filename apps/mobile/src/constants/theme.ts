/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { colors as brand } from '@booksyde/theme';
import { Platform } from 'react-native';

// Colours come from the shared @booksyde/theme package so web and mobile match.
export const Colors = {
  light: {
    text: brand.light.text,
    background: brand.light.background,
    backgroundElement: brand.light.surface,
    backgroundSelected: brand.light.surfaceRaised,
    textSecondary: brand.light.textMuted,
    primary: brand.light.primary,
    primaryText: brand.light.primaryText,
    accent: brand.light.accent,
    highlight: brand.light.highlight,
    border: brand.light.border,
  },
  dark: {
    text: brand.dark.text,
    background: brand.dark.background,
    backgroundElement: brand.dark.surface,
    backgroundSelected: brand.dark.surfaceRaised,
    textSecondary: brand.dark.textMuted,
    primary: brand.dark.primary,
    primaryText: brand.dark.primaryText,
    accent: brand.dark.accent,
    highlight: brand.dark.highlight,
    border: brand.dark.border,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** Display serif (loaded in app/_layout.tsx) for headings and the wordmark. */
export const DisplayFonts = {
  regular: 'InstrumentSerif_400Regular',
  italic: 'InstrumentSerif_400Regular_Italic',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Height of the tab bar above the home indicator (components/app-tabs.tsx). */
export const TabBarHeight = 56;
/** Room to leave at the foot of a tab screen so its last item clears the bar (add the safe-area inset). */
export const BottomTabInset = Platform.select({ ios: TabBarHeight, android: TabBarHeight }) ?? 0;
export const MaxContentWidth = 800;
/** The page column on iPad (from 768pt wide): the web's max-w-6xl. Read it through useBreakpoint(). */
export const WideContentWidth = 1152;

/**
 * From iPadOS 26 every iPad app has window controls (close / minimise / tile)
 * in its top-left corner, over the app's own content. Anything pinned to that
 * corner moves right by this much to clear them, as Apple's own toolbars do.
 */
export const WindowControlsInset =
  Platform.OS === 'ios' && Platform.isPad && parseInt(String(Platform.Version), 10) >= 26 ? 72 : 0;

/**
 * How far any text may grow with the reader's iOS/Android text size: twice its
 * normal size. Past that, words break mid-line and buttons lose their shape.
 * Set for the whole app by `@/components/text`.
 */
export const MaxTextScale = 2;
/**
 * How far display headings may grow with the reader's iOS/Android text size.
 * Body text grows up to MaxTextScale; the big serif headings are already large, so they
 * grow only a little (as iOS's own large titles do). Pass as
 * `maxFontSizeMultiplier` on display Text.
 */
export const DisplayMaxScale = 1.15;
/** From this text size up (iOS's largest ordinary one and the accessibility ones), tight layouts switch to a roomier one. */
export const LargeTextFrom = 1.3;
/** Small UI chrome in fixed-height bars (tab labels, pill buttons). */
export const ChromeMaxScale = 1.2;
