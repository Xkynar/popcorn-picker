import { Image, type ImageStyle } from 'expo-image';
import { useState } from 'react';
import type { StyleProp } from 'react-native';

import { colors } from '../theme';

/** Shows the first image that loads, falling back through `urls`. */
export function Poster({ urls, style }: { urls: (string | null | undefined)[]; style: StyleProp<ImageStyle> }) {
  const sources = urls.filter((u): u is string => !!u);
  const [index, setIndex] = useState(0);
  return (
    <Image
      source={sources[index]}
      onError={() => setIndex((i) => i + 1)}
      style={[{ backgroundColor: colors.surface }, style]}
      contentFit="cover"
      transition={150}
    />
  );
}
