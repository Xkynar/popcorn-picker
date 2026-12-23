import { LinearGradient } from 'expo-linear-gradient';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { displayTitle } from '../api/movies';
import { colors, fonts } from '../theme';
import type { MovieWithRating } from '../types';
import { Poster } from './Poster';
import { ThreeDText } from './ThreeDText';

interface Props {
  item: MovieWithRating | null;
  rank: number | null;
  onClose: () => void;
}

/** Full-screen page for one movie. Android back closes it. */
export function MovieDetail({ item, rank, onClose }: Props) {
  return (
    <Modal
      visible={item !== null}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {item ? <DetailBody item={item} rank={rank} onClose={onClose} /> : null}
    </Modal>
  );
}

function DetailBody({ item, rank, onClose }: { item: MovieWithRating; rank: number | null; onClose: () => void }) {
  const { movie, rating } = item;
  const insets = useSafeAreaInsets();
  const title = displayTitle(movie);
  const year = movie.releaseDate.getFullYear();

  const facts: [string, string | null][] = [
    ['Genre', movie.genre],
    ['Runtime', movie.duration],
    ['Rating', movie.classification],
    ['Released', movie.releaseDate.toLocaleDateString('pt-PT')],
    ['Formats', movie.formats.length ? movie.formats.join(' · ') : null],
    ['Director', movie.director],
    ['Cast', movie.cast],
  ];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 48 + insets.bottom }]}>
        <View style={styles.hero}>
          <Poster
            urls={[movie.backdropUrl, movie.posterUrl, rating?.posterUrl]}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(11,16,32,0.35)', 'transparent', colors.bg]}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={styles.head}>
          <Poster urls={[movie.posterUrl, rating?.posterUrl]} style={styles.poster} />
          <View style={styles.headText}>
            {rank ? <ThreeDText style={styles.rank}>{`#${rank}`}</ThreeDText> : null}
            <Text style={styles.title}>{title}</Text>
            {movie.title && movie.title !== movie.originalTitle ? (
              <Text style={styles.original}>
                {movie.originalTitle} ({year})
              </Text>
            ) : (
              <Text style={styles.original}>{year}</Text>
            )}

          </View>
        </View>

        <BigScores item={item} />

        <View style={styles.links}>
          {movie.trailerUrl ? (
            <LinkRow
              icon="▶"
              label="Watch the trailer"
              detail="YouTube"
              onPress={() => Linking.openURL(movie.trailerUrl!)}
            />
          ) : null}
          {movie.listings.map((listing) => (
            <LinkRow
              key={listing.cinemaId}
              icon="🎟"
              label={listing.cinemaName}
              detail="Showtimes and tickets"
              onPress={() => listing.url && Linking.openURL(listing.url)}
            />
          ))}
          {rating ? (
            <LinkRow
              icon="🍅"
              label="Rotten Tomatoes"
              detail="Reviews"
              onPress={() => Linking.openURL(rating.url)}
            />
          ) : null}
        </View>

        {movie.synopsis ? (
          <Section title="Synopsis">
            <Text style={styles.synopsis}>{movie.synopsis}</Text>
          </Section>
        ) : null}

        <Section title="Details">
          {facts
            .filter((f): f is [string, string] => !!f[1])
            .map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <Text style={styles.factLabel}>{label}</Text>
                <Text style={styles.factValue}>{value}</Text>
              </View>
            ))}
        </Section>

      </ScrollView>

      <SafeAreaView edges={['top']} style={styles.backWrap} pointerEvents="box-none">
        <Pressable
          onPress={onClose}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

function BigScores({ item }: { item: MovieWithRating }) {
  const { rating } = item;
  if (!rating) {
    return <Text style={styles.noRating}>Not found on Rotten Tomatoes yet.</Text>;
  }
  const lens = (kind: 'critics' | 'audience', score: number | null, label: string, sub: string | null) => (
    <View
      style={[
        styles.lens,
        { backgroundColor: kind === 'critics' ? colors.critics : colors.audience },
        kind === 'critics' ? { borderBottomLeftRadius: 28 } : { borderBottomRightRadius: 28 },
        score === null && { opacity: 0.45 },
      ]}
    >
      <Text style={styles.lensScore}>{score === null ? '–' : `${score}%`}</Text>
      <Text style={styles.lensLabel}>{label}</Text>
      {sub ? <Text style={styles.lensSub}>{sub}</Text> : null}
    </View>
  );
  const verdict = (s: number | null, good: string, bad: string) => (s === null ? null : s >= 60 ? good : bad);
  return (
    <View style={styles.glasses}>
      {lens(
        'critics',
        rating.criticsScore,
        'Critics',
        rating.certifiedFresh ? 'Certified Fresh' : verdict(rating.criticsScore, 'Fresh', 'Rotten'),
      )}
      <View style={styles.bridge} />
      {lens('audience', rating.audienceScore, 'Audience', verdict(rating.audienceScore, 'Upright', 'Spilled'))}
    </View>
  );
}

/** A plain row in the links card: icon, label, small detail, and an arrow. */
function LinkRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: string;
  label: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => [styles.linkRow, pressed && { backgroundColor: colors.divider }]}
    >
      <Text style={styles.linkIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.linkLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.linkDetail}>{detail}</Text>
      </View>
      <Text style={styles.linkArrow}>↗</Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 48 },
  hero: { height: 240, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -90, paddingHorizontal: 16 },
  poster: { width: 110, height: 162, borderRadius: 12, borderWidth: 3, borderColor: colors.black },
  headText: { flex: 1, marginLeft: 14, paddingBottom: 4 },
  rank: { color: colors.text, fontFamily: fonts.display, fontSize: 22 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 22, marginTop: 4 },
  original: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13, marginTop: 2 },
  glasses: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginTop: 22 },
  lens: {
    flex: 1,
    borderWidth: 3,
    borderColor: colors.black,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  bridge: { width: 16, height: 6, backgroundColor: colors.black, marginTop: -30 },
  lensScore: { color: '#fff', fontFamily: fonts.display, fontSize: 30 },
  lensLabel: { color: '#fff', fontFamily: fonts.bold, fontSize: 13, marginTop: 2 },
  lensSub: { color: 'rgba(255,255,255,0.8)', fontFamily: fonts.medium, fontSize: 11 },
  noRating: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontStyle: 'italic',
    paddingHorizontal: 16,
    marginTop: 22,
  },
  links: {
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  linkIcon: { width: 28, fontSize: 16, color: colors.text },
  linkLabel: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  linkDetail: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, marginTop: 1 },
  linkArrow: { color: colors.textMuted, fontSize: 16, marginLeft: 8 },
  section: { paddingHorizontal: 16, marginTop: 26 },
  sectionTitle: {
    color: colors.textMuted,
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  synopsis: { color: colors.text, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  fact: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  factLabel: { width: 90, color: colors.textMuted, fontFamily: fonts.medium, fontSize: 14 },
  factValue: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: 14 },
  backWrap: { position: 'absolute', top: 0, left: 0 },
  back: {
    margin: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(11,16,32,0.75)',
    borderWidth: 2,
    borderColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: colors.text, fontSize: 28, lineHeight: 30, marginTop: -3 },
});
