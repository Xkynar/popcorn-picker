import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { displayTitle } from '../api/movies';
import { colors, fonts } from '../theme';
import type { MovieWithRating } from '../types';
import { movieMeta } from './movieMeta';
import { Poster } from './Poster';
import { ScoreChips } from './ScoreChips';

/** The top-ranked film, big. */
export function HeroCard({ item, onPress }: { item: MovieWithRating; onPress: () => void }) {
  const { movie, rating } = item;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      onPress={onPress}
    >
      <Poster
        urls={[movie.backdropUrl, movie.posterUrl, rating?.posterUrl]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['transparent', 'rgba(11,16,32,0.75)', colors.bg]}
        locations={[0.2, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.rank}>1</Text>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {displayTitle(movie)}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {movieMeta(movie)}
        </Text>
        <ScoreChips rating={rating} listings={movie.listings} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 170,
    borderRadius: 18,
    overflow: 'hidden',
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  rank: {
    position: 'absolute',
    top: 10,
    left: 14,
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 28,
    textShadowColor: colors.critics,
    textShadowOffset: { width: -2, height: 0 },
    textShadowRadius: 0.1,
  },
  body: { padding: 14 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 18 },
  meta: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, marginVertical: 6 },
});
