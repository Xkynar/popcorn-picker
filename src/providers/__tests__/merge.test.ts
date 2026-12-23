import type { Movie } from '../../types';
import { fetchAllCinemas } from '../index';
import { mergeCatalogs, movieKey } from '../merge';
import type { CinemaProvider } from '../types';

const movie = (cinemaId: string, overrides: Partial<Movie> = {}): Movie => ({
  id: movieKey('Dune: Part Two', new Date(2024, 2, 1)),
  originalTitle: 'Dune: Part Two',
  title: null,
  releaseDate: new Date(2024, 2, 1),
  genre: null,
  classification: null,
  duration: null,
  synopsis: null,
  director: null,
  cast: null,
  posterUrl: null,
  backdropUrl: null,
  trailerUrl: null,
  formats: [],
  listings: [{ cinemaId, cinemaName: cinemaId.toUpperCase(), movieId: `${cinemaId}-1`, url: null }],
  ...overrides,
});

describe('mergeCatalogs', () => {
  it('joins the same film from two chains, earlier chains winning', () => {
    const [merged, ...rest] = mergeCatalogs([
      [movie('nos', { title: 'Duna: Parte Dois' })],
      [movie('uci', { title: 'Dune 2', synopsis: 'Sand.' })],
    ]);
    expect(rest).toEqual([]);
    expect(merged.title).toBe('Duna: Parte Dois');
    expect(merged.synopsis).toBe('Sand.');
    expect(merged.listings.map((l) => l.cinemaId)).toEqual(['nos', 'uci']);
  });

  it('keeps different films apart', () => {
    const other = movie('uci', { id: movieKey('Up', new Date(2009, 0, 1)), originalTitle: 'Up' });
    expect(mergeCatalogs([[movie('nos')], [other]])).toHaveLength(2);
  });

  it('matches titles regardless of accents and punctuation', () => {
    expect(movieKey('Amélie', new Date(2001, 0, 1))).toBe(movieKey('amelie!', new Date(2001, 5, 1)));
  });
});

describe('fetchAllCinemas', () => {
  const provider = (id: string, result: Movie[] | Error): CinemaProvider => ({
    id,
    name: id,
    fetchMovies: () => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)),
  });

  it('skips a chain that fails', async () => {
    const movies = await fetchAllCinemas(fetch, [
      provider('nos', [movie('nos')]),
      provider('uci', new Error('down')),
    ]);
    expect(movies).toHaveLength(1);
  });

  it('fails when every chain fails', async () => {
    await expect(fetchAllCinemas(fetch, [provider('nos', new Error('down'))])).rejects.toThrow('down');
  });
});
