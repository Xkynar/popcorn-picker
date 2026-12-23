import type { Movie } from '../types';
import { mergeCatalogs } from './merge';
import { nos } from './nos';
import type { CinemaProvider } from './types';
import { uci } from './uci';

/** Cinema chains to show, in order of preference for movie details. */
export const PROVIDERS: CinemaProvider[] = [nos, uci];

/**
 * Fetch every chain and merge them. A chain that fails is skipped; this only
 * throws when all of them fail.
 */
export async function fetchAllCinemas(
  fetchFn: typeof fetch = fetch,
  providers: CinemaProvider[] = PROVIDERS,
  onProviderError?: (provider: CinemaProvider, error: unknown) => void,
): Promise<Movie[]> {
  const results = await Promise.allSettled(providers.map((p) => p.fetchMovies(fetchFn)));
  results.forEach((r, i) => {
    if (r.status === 'rejected') onProviderError?.(providers[i], r.reason);
  });
  const ok = results.filter((r): r is PromiseFulfilledResult<Movie[]> => r.status === 'fulfilled');
  if (ok.length === 0) {
    const first = results[0] as PromiseRejectedResult | undefined;
    throw first?.reason ?? new Error('No cinemas configured');
  }
  return mergeCatalogs(ok.map((r) => r.value));
}
