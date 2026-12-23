import type { Movie, MovieWithRating, Rating } from '../types';
import { fetchAllCinemas } from '../providers';
import { fetchRating } from './rottenTomatoes';

/** At most this many Rotten Tomatoes lookups run at the same time. */
export const RATING_CONCURRENCY = 4;

/** Run `fn` over `items` with at most `limit` calls in flight, keeping order. */
export async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export type SortKey = 'critics' | 'audience';

/** Highest score first; unrated movies last, then alphabetical. */
export function sortMovies(movies: MovieWithRating[], key: SortKey): MovieWithRating[] {
  const score = (m: MovieWithRating) =>
    (key === 'critics' ? m.rating?.criticsScore : m.rating?.audienceScore) ?? -1;
  const other = (m: MovieWithRating) =>
    (key === 'critics' ? m.rating?.audienceScore : m.rating?.criticsScore) ?? -1;
  return [...movies].sort(
    (a, b) =>
      score(b) - score(a) ||
      other(b) - other(a) ||
      displayTitle(a.movie).localeCompare(displayTitle(b.movie)),
  );
}

export function displayTitle(movie: Movie): string {
  return movie.title ?? movie.originalTitle;
}

/**
 * Fetch what's in theaters at every cinema chain and look up every rating.
 * A failed lookup keeps the previous rating, if any, instead of dropping it.
 */
export async function fetchMoviesWithRatings(
  previous: MovieWithRating[] = [],
  fetchFn: typeof fetch = fetch,
  onCinemaError?: (cinemaName: string, message: string) => void,
): Promise<MovieWithRating[]> {
  const movies = await fetchAllCinemas(fetchFn, undefined, (provider, error) =>
    onCinemaError?.(provider.name, error instanceof Error ? error.message : String(error)),
  );
  const known = new Map(previous.map((m) => [m.movie.id, m.rating]));

  return mapWithLimit(movies, RATING_CONCURRENCY, async (movie) => {
    let rating: Rating | null;
    try {
      rating = await fetchRating(movie.originalTitle, movie.releaseDate.getFullYear(), fetchFn);
    } catch {
      rating = known.get(movie.id) ?? null;
    }
    return { movie, rating };
  });
}
