import { type ComponentProps, createContext, useContext } from 'react';
// eslint-disable-next-line no-restricted-imports -- the one place that wraps these
import { Link as RouterLink } from 'expo-router';
import {
  // eslint-disable-next-line no-restricted-imports
  Text as NativeText,
  // eslint-disable-next-line no-restricted-imports
  TextInput as NativeTextInput,
} from 'react-native';

import { MaxTextScale } from '@/constants/theme';

const InsideText = createContext(false);

/**
 * React Native's Text, growing with the reader's text size only as far as
 * MaxTextScale. Pass a smaller `maxFontSizeMultiplier` where there's less room.
 * Text inside other text keeps its parent's limit.
 */
export function Text({ maxFontSizeMultiplier, ...rest }: ComponentProps<typeof NativeText>) {
  const nested = useContext(InsideText);
  const text = <NativeText maxFontSizeMultiplier={maxFontSizeMultiplier ?? (nested ? undefined : MaxTextScale)} {...rest} />;
  return nested ? text : <InsideText value={true}>{text}</InsideText>;
}

/** React Native's TextInput, with the same limit. */
export function TextInput({ maxFontSizeMultiplier = MaxTextScale, ...rest }: ComponentProps<typeof NativeTextInput>) {
  return <NativeTextInput maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} />;
}

/** expo-router's Link, which draws its own text unless it's `asChild`, with the same limit. */
export function Link(props: ComponentProps<typeof RouterLink>) {
  const nested = useContext(InsideText);
  return <RouterLink {...(props.asChild || nested ? {} : { maxFontSizeMultiplier: MaxTextScale })} {...props} />;
}
