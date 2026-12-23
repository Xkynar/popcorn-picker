import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SortKey } from '../api/movies';
import { colors, fonts } from '../theme';

/** Critics / Audience switch drawn as a pair of 3D glasses. */
export function SortGlasses({ value, onChange }: { value: SortKey; onChange: (key: SortKey) => void }) {
  const lens = (key: SortKey, label: string, side: 'left' | 'right') => {
    const active = value === key;
    const fill = key === 'critics' ? colors.critics : colors.audience;
    return (
      <Pressable
        onPress={() => onChange(key)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={[
          styles.lens,
          side === 'left' ? { borderBottomLeftRadius: 22 } : { borderBottomRightRadius: 22 },
          { backgroundColor: active ? fill : colors.surface },
        ]}
      >
        <Text style={[styles.label, !active && styles.muted]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.glasses}>
      {lens('critics', 'Critics', 'left')}
      <View style={styles.bridge} />
      {lens('audience', 'Audience', 'right')}
    </View>
  );
}

const styles = StyleSheet.create({
  glasses: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  lens: {
    minWidth: 104,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 3,
    borderColor: colors.black,
    borderRadius: 6,
    alignItems: 'center',
  },
  bridge: { width: 12, height: 5, backgroundColor: colors.black, marginTop: -14 },
  label: { color: colors.text, fontFamily: fonts.bold, fontSize: 14 },
  muted: { color: colors.textMuted },
});
