import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchMoviesWithRatings } from '../api/movies';
import type { MovieWithRating } from '../types';

const CACHE_KEY = 'popcorn-picker/movies/v9';
/** Cached results newer than this are shown without refetching. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

interface Cached {
  savedAt: number;
  movies: MovieWithRating[];
}

function revive(movies: MovieWithRating[]): MovieWithRating[] {
  return movies.map((m) => ({
    ...m,
    movie: {
      ...m.movie,
      releaseDate: new Date(m.movie.releaseDate),
    },
  }));
}

async function readCache(): Promise<Cached | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Cached;
    return { ...cached, movies: revive(cached.movies) };
  } catch {
    return null;
  }
}

export function useMovies() {
  const [movies, setMovies] = useState<MovieWithRating[]>([]);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Cinemas that failed on the last refresh, e.g. "UCI Cinemas returned 403". */
  const [warnings, setWarnings] = useState<string[]>([]);
  const moviesRef = useRef<MovieWithRating[]>([]);

  const load = useCallback(async () => {
    setError(null);
    const failed: string[] = [];
    try {
      const fresh = await fetchMoviesWithRatings(moviesRef.current, fetch, (cinema, message) =>
        failed.push(message.startsWith(cinema) ? message : `${cinema}: ${message}`),
      );
      const savedAt = Date.now();
      moviesRef.current = fresh;
      setMovies(fresh);
      setUpdatedAt(new Date(savedAt));
      setWarnings(failed);
      // Only cache complete results, so a failed cinema is retried next time.
      if (failed.length === 0) {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt, movies: fresh }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cached = await readCache();
      if (cached) {
        moviesRef.current = cached.movies;
        setMovies(cached.movies);
        setUpdatedAt(new Date(cached.savedAt));
      }
      if (!cached || Date.now() - cached.savedAt > MAX_AGE_MS) await load();
      setLoading(false);
    })();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { movies, updatedAt, loading, refreshing, error, warnings, refresh };
}
