import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { colors } from '../theme';

/** Big heading with a red/blue 3D-glasses offset. Only for large text. */
export function ThreeDText({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return (
    <View>
      <Text style={[style, styles.layer, { color: colors.critics, left: -2, right: 2 }]} numberOfLines={1} aria-hidden>
        {children}
      </Text>
      <Text style={[style, styles.layer, { color: colors.audience, left: 2, right: -2 }]} numberOfLines={1} aria-hidden>
        {children}
      </Text>
      <Text style={style} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0 },
});
