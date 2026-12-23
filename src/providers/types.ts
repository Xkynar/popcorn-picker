import type { Movie } from '../types';

/**
 * A cinema chain. Each one turns its own catalog into Movies with a single
 * Listing for itself; `mergeCatalogs` then joins the same film across chains.
 *
 * To add a chain (e.g. UCI): write a provider like `nos.ts` and add it to
 * `PROVIDERS` in `index.ts`.
 */
export interface CinemaProvider {
  id: string;
  name: string;
  fetchMovies(fetchFn?: typeof fetch): Promise<Movie[]>;
}
