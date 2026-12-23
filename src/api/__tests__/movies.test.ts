import { fetchMoviesWithRatings, mapWithLimit, sortMovies } from '../movies';
import type { MovieWithRating } from '../../types';

const entry = (id: string, critics: number | null, audience: number | null = null): MovieWithRating => ({
  movie: {
    id,
    originalTitle: id,
    title: null,
    releaseDate: new Date(2026, 0, 1),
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
    listings: [],
  },
  rating:
    critics === null && audience === null
      ? null
      : { criticsScore: critics, audienceScore: audience, certifiedFresh: false, url: '', posterUrl: null },
});

describe('sortMovies', () => {
  it('sorts by score, keeps 0 above unrated, and unrated last', () => {
    const sorted = sortMovies([entry('c', null), entry('a', 0), entry('b', 90)], 'critics');
    expect(sorted.map((m) => m.movie.id)).toEqual(['b', 'a', 'c']);
  });

  it('can sort by audience score', () => {
    const sorted = sortMovies([entry('a', 90, 50), entry('b', 40, 80)], 'audience');
    expect(sorted.map((m) => m.movie.id)).toEqual(['b', 'a']);
  });
});

describe('mapWithLimit', () => {
  it('never runs more than the limit at once and keeps order', async () => {
    let running = 0;
    let peak = 0;
    const result = await mapWithLimit([1, 2, 3, 4, 5, 6, 7, 8, 9], 4, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 2;
    });
    expect(peak).toBe(4);
    expect(result).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18]);
  });
});

describe('fetchMoviesWithRatings', () => {
  const catalog = {
    data: {
      movieList: {
        items: [{ uuid: 'up', originaltitle: 'Up', releasedate: '2009-09-10T00:00', intheaters: true }],
      },
    },
  };
  const json = (body: unknown, ok = true) =>
    Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) } as Response);

  it('combines the catalog with Rotten Tomatoes scores', async () => {
    const fetchFn = jest.fn((url: string) =>
      url.includes('nos.pt')
        ? json(catalog)
        : json({
            results: [
              {
                index: 'content_rt',
                hits: [
                  { title: 'Upgrade', releaseYear: 2009, vanity: 'upgrade' },
                  {
                    title: 'Up',
                    releaseYear: 2009,
                    vanity: 'up',
                    posterImageUrl: 'https://resizing.flixster.com/up.jpg',
                    rottenTomatoes: { criticsScore: 98, audienceScore: 90, certifiedFresh: true },
                  },
                ],
              },
            ],
          }),
    ) as unknown as typeof fetch;

    const [result] = await fetchMoviesWithRatings([], fetchFn);
    expect(result.rating).toEqual({
      criticsScore: 98,
      audienceScore: 90,
      certifiedFresh: true,
      url: 'https://www.rottentomatoes.com/m/up',
      posterUrl: 'https://resizing.flixster.com/up.jpg',
    });
  });

  it('keeps the previous rating when a lookup fails', async () => {
    const fetchFn = jest.fn((url: string) =>
      url.includes('nos.pt') ? json(catalog) : json({}, false),
    ) as unknown as typeof fetch;
    const previous = [{ ...entry('up', 77), movie: { ...entry('up', 77).movie, id: 'up|2009' } }];

    const [result] = await fetchMoviesWithRatings(previous, fetchFn);
    expect(result.rating?.criticsScore).toBe(77);
  });

  it('fails when the catalog is unavailable', async () => {
    const fetchFn = jest.fn(() => json({}, false)) as unknown as typeof fetch;
    await expect(fetchMoviesWithRatings([], fetchFn)).rejects.toThrow('NOS Cinemas returned 500');
  });
});
