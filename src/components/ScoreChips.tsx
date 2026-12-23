import { StyleSheet, Text, View } from 'react-native';

import type { Listing, Rating } from '../types';
import { colors, fonts } from '../theme';
import { ScoreChip } from './ScoreChip';

/** "NOS Cinemas" -> "NOS". */
export function cinemaShortName(listing: Listing): string {
  return listing.cinemaName.replace(/\s*cinemas?$/i, '');
}

/**
 * The two lenses joined by a bridge, like the glasses in the logo, followed
 * by the chains the film is playing at.
 */
export function ScoreChips({ rating, listings }: { rating: Rating | null; listings: Listing[] }) {
  return (
    <View style={styles.row}>
      {rating ? (
        <>
          <ScoreChip kind="critics" score={rating.criticsScore} />
          <View style={styles.bridge} />
          <ScoreChip kind="audience" score={rating.audienceScore} />
        </>
      ) : (
        <Text style={styles.none}>No scores</Text>
      )}
      <View style={styles.cinemas}>
        {listings.map((l) => (
          <View key={l.cinemaId} style={styles.cinema}>
            <Text style={styles.cinemaText}>{cinemaShortName(l)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  bridge: { width: 6, height: 3, backgroundColor: colors.black, marginTop: -8 },
  none: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, fontStyle: 'italic' },
  cinemas: { flexDirection: 'row', gap: 4, marginLeft: 10 },
  cinema: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: 'rgba(255, 250, 218, 0.06)',
  },
  cinemaText: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.5 },
});
