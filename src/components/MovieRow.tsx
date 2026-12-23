import { Pressable, StyleSheet, Text, View } from 'react-native';

import { displayTitle } from '../api/movies';
import { colors, fonts } from '../theme';
import type { MovieWithRating } from '../types';
import { movieMeta } from './movieMeta';
import { Poster } from './Poster';
import { ScoreChips } from './ScoreChips';

export function MovieRow({
  item,
  rank,
  onPress,
}: {
  item: MovieWithRating;
  rank: number;
  onPress: () => void;
}) {
  const { movie, rating } = item;
  const meta = movieMeta(movie);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      onPress={onPress}
    >
      <Text style={styles.rank}>{rank}</Text>
      <Poster urls={[movie.posterUrl, rating?.posterUrl]} style={styles.poster} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {displayTitle(movie)}
        </Text>
        {meta ? (
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        <View style={styles.chips}>
          <ScoreChips rating={rating} listings={movie.listings} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    marginHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rank: {
    width: 30,
    color: colors.text,
    opacity: 0.35,
    fontFamily: fonts.display,
    fontSize: 20,
    textAlign: 'center',
  },
  poster: { width: 52, height: 76, borderRadius: 8, marginLeft: 6 },
  body: { flex: 1, marginLeft: 12 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  meta: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, marginTop: 2 },
  chips: { marginTop: 8 },
});
