import { BowlbyOne_400Regular } from '@expo-google-fonts/bowlby-one';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { Image } from 'expo-image';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { sortMovies, type SortKey } from './src/api/movies';
import { HeroCard } from './src/components/HeroCard';
import { MovieDetail } from './src/components/MovieDetail';
import { MovieRow } from './src/components/MovieRow';
import { SortGlasses } from './src/components/SortGlasses';
import { ThreeDText } from './src/components/ThreeDText';
import { useMovies } from './src/hooks/useMovies';
import { colors, fonts } from './src/theme';
import type { MovieWithRating } from './src/types';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BowlbyOne_400Regular,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <MovieList />
    </SafeAreaProvider>
  );
}

function Header({ sort, onSort }: { sort: SortKey; onSort: (key: SortKey) => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Image source={require('./assets/logo-header.png')} style={styles.logo} />
        <ThreeDText style={styles.heading}>Popcorn Picker</ThreeDText>
      </View>
      <SortGlasses value={sort} onChange={onSort} />
    </View>
  );
}

function MovieList() {
  const { movies, updatedAt, loading, refreshing, error, warnings, refresh } = useMovies();
  const [sort, setSort] = useState<SortKey>('critics');
  const sorted = useMemo(() => sortMovies(movies, sort), [movies, sort]);
  const [top, ...rest] = sorted;
  const [selected, setSelected] = useState<MovieWithRating | null>(null);
  const selectedRank = selected ? sorted.indexOf(selected) + 1 || null : null;

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      {loading && movies.length === 0 ? (
        <>
          <Header sort={sort} onSort={setSort} />
          <View style={styles.center}>
            <ActivityIndicator color={colors.text} size="large" />
            <Text style={styles.hint}>Fetching movies and scores…</Text>
          </View>
        </>
      ) : (
        <FlatList
          data={rest}
          keyExtractor={(item) => item.movie.id}
          renderItem={({ item, index }) => (
            <MovieRow item={item} rank={index + 2} onPress={() => setSelected(item)} />
          )}
          ListHeaderComponent={
            <>
              <Header sort={sort} onSort={setSort} />
              {error ? <Text style={styles.error}>Couldn't refresh: {error}</Text> : null}
              {warnings.map((w) => (
                <Text key={w} style={styles.warning}>
                  Couldn't load {w}. Pull down to retry.
                </Text>
              ))}
              {top ? <HeroCard item={top} onPress={() => setSelected(top)} /> : null}
            </>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.text}
              colors={[colors.critics, colors.audience]}
              progressBackgroundColor={colors.surface}
            />
          }
          ListEmptyComponent={
            top ? undefined : <Text style={styles.hint}>No movies in theaters right now.</Text>
          }
          ListFooterComponent={
            updatedAt ? (
              <Text style={styles.footer}>
                Updated {updatedAt.toLocaleString()}
              </Text>
            ) : undefined
          }
        />
      )}
      <MovieDetail item={selected} rank={selectedRank} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  logo: { width: 42, height: 42, marginRight: 10 },
  heading: { color: colors.text, fontFamily: fonts.display, fontSize: 23 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.textMuted, fontFamily: fonts.regular, textAlign: 'center', marginTop: 12 },
  error: {
    color: colors.critics,
    fontFamily: fonts.medium,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  warning: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  footer: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: 'center',
    padding: 20,
  },
});
