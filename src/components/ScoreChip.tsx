import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme';

interface Props {
  kind: 'critics' | 'audience';
  score: number | null;
}

/** A small lens: red on the left for critics, blue on the right for audience. */
export function ScoreChip({ kind, score }: Props) {
  const critics = kind === 'critics';
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: critics ? colors.critics : colors.audience },
        critics ? { borderBottomLeftRadius: 12 } : { borderBottomRightRadius: 12 },
        score === null && styles.empty,
      ]}
      accessibilityLabel={`${critics ? 'Critics' : 'Audience'} ${score ?? 'no'} percent`}
    >
      <Text style={styles.text}>{score === null ? '–' : `${score}%`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 48,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: colors.black,
    borderRadius: 6,
    alignItems: 'center',
  },
  empty: { opacity: 0.45 },
  text: { color: '#fff', fontFamily: fonts.bold, fontSize: 13 },
});
