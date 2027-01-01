import { useState } from 'react';
import { type StyleProp, type TextStyle, View } from 'react-native';

import { Text } from '@/components/text';
import { DisplayFonts, DisplayMaxScale } from '@/constants/theme';

// How many lines of the paragraph sit beside the big first letter.
const CapLines = 2;
// The letter's own line height, as a share of its size: roomy enough for the glyph.
const CapLineRatio = 1.3;
// How far the letter is pulled up (negative) or pushed down, as a share of its size.
const CapRaise = -0.14;

/**
 * A paragraph that opens with a drop cap: a large first letter spanning the first
 * two lines, the text wrapping beside it and then running full width beneath.
 *
 * React Native has no float, and an oversized letter set inline gets clipped to the
 * paragraph's line height, so the paragraph is measured once beside the letter and
 * split where its second line ends.
 */
export function DropCapParagraph({
  text,
  color,
  capColor,
  fontSize,
  lineHeight,
}: {
  text: string;
  color: string;
  capColor: string;
  fontSize: number;
  lineHeight: number;
}) {
  const cap = text.charAt(0);
  const rest = text.slice(1);
  // Where the text beside the letter ends, measured for this text at this width.
  const [split, setSplit] = useState<{ key: string; at: number } | null>(null);
  const [width, setWidth] = useState(0);
  const key = `${width}:${text}`;
  const at = split?.key === key ? split.at : null;

  const body: StyleProp<TextStyle> = { color, fontSize, lineHeight };
  // Sized so the letter runs from the top of the first line to the second line's baseline.
  const capSize = lineHeight * CapLines;

  return (
    <View accessible accessibilityLabel={text} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      <View style={{ flexDirection: 'row' }}>
        {/* The letter's slot is exactly two lines tall. The letter itself gets a line box
            taller than its glyph, so iOS has room to draw it whole, and is pulled up so
            it sits on the second line's baseline. */}
        <View style={{ height: lineHeight * CapLines, marginRight: fontSize * 0.5 }}>
          <Text
            maxFontSizeMultiplier={DisplayMaxScale}
            style={{
              fontFamily: DisplayFonts.regular,
              fontSize: capSize,
              lineHeight: capSize * CapLineRatio,
              marginTop: capSize * CapRaise,
              color: capColor,
            }}>
            {cap}
          </Text>
        </View>
        <Text
          // Remounting on a new width or text measures the paragraph again.
          key={key}
          style={[body, { flex: 1 }]}
          onTextLayout={(e) => {
            if (at !== null) return;
            const lines = e.nativeEvent.lines.slice(0, CapLines);
            setSplit({ key, at: lines.reduce((n, l) => n + l.text.length, 0) });
          }}>
          {at === null ? rest : rest.slice(0, at)}
        </Text>
      </View>
      {at !== null && at < rest.length ? <Text style={body}>{rest.slice(at).trimStart()}</Text> : null}
    </View>
  );
}
