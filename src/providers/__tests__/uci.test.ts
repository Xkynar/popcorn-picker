import nosCatalog from './fixtures/nos-catalog.json';
import showtimes from './fixtures/uci-showtimes.json';
import { mergeCatalogs } from '../merge';
import { parseCatalog } from '../nos';
import { extractToken, parseShowtimes, resetUciToken, tokenExpiry, uci, uciFilmUrl } from '../uci';

describe('parseShowtimes (real UCI data)', () => {
  const movies = parseShowtimes(showtimes);
  const byTitle = (t: string) => movies.find((m) => m.title === t)!;

  it('turns films with showtimes into movies', () => {
    expect(movies.map((m) => m.title).sort()).toEqual([
      'Astérix: O Reino Da Núbia',
      'Club Kid',
      'Dune Duna Parte Três',
      'The Hunger Games: Amanhecer Na Ceifa',
    ]);
  });

  it('resolves genres, rating, runtime, director and cast', () => {
    const dune = byTitle('Dune Duna Parte Três');
    expect(dune.genre).toBe('Ação, Aventura, Ficção científica');
    expect(dune.classification).toBe('M12');
    expect(dune.duration).toBe('2h30');
    expect(dune.director).toBeTruthy();
    expect(dune.cast).toContain('Zendaya');
    expect(dune.synopsis).toMatch(/Villeneuve/);
  });

  it('links to the film page and the Vista poster', () => {
    const dune = byTitle('Dune Duna Parte Três');
    expect(dune.listings[0].url).toBe(
      'https://www.ucicinemas.pt/filmes/dune-duna-parte-tres/HO00003687/',
    );
    expect(dune.posterUrl).toMatch(/FilmPosterGraphic\/HO00003687/);
    expect(uciFilmUrl('X1', 'Astérix: O Reino')).toBe('https://www.ucicinemas.pt/filmes/asterix-o-reino/X1/');
  });

  it('throws on an unexpected payload', () => {
    expect(() => parseShowtimes({})).toThrow();
  });

});

describe('merging NOS and UCI (real data)', () => {
  const merged = mergeCatalogs([parseCatalog(nosCatalog), parseShowtimes(showtimes)]);
  const find = (original: string) => merged.find((m) => m.originalTitle === original);

  it('joins films both chains show, keeping NOS details', () => {
    const club = find('Club Kid')!;
    expect(club.listings.map((l) => l.cinemaId)).toEqual(['nos', 'uci']);
    const hunger = find('The Hunger Games - Sunrise on the Reaping')!;
    expect(hunger.title).toBe('The Hunger Games - Amanhecer na Ceifa');
    expect(hunger.listings.map((l) => l.cinemaId)).toEqual(['nos', 'uci']);
  });

  it('keeps UCI-only films', () => {
    expect(merged.find((m) => m.title === 'Dune Duna Parte Três')!.listings.map((l) => l.cinemaId)).toEqual([
      'uci',
    ]);
  });
});

describe('UCI access token', () => {
  // A fake JWT whose payload is {"exp": 4102444800} (2100-01-01).
  const jwt = `x.${btoa(JSON.stringify({ exp: 4102444800 })).replace(/=+$/, '')}.y`;
  const html = `<script>window.cfg={"api":{"apiUrl":"https://vwc.example/WSVistaWebClient","authToken":"${jwt}"}}</script>`;

  beforeEach(() => resetUciToken());

  it('reads the token and API URL from the page', () => {
    expect(extractToken(html)).toEqual({ value: jwt, apiUrl: 'https://vwc.example/WSVistaWebClient' });
    expect(extractToken('<html></html>')).toBeNull();
    expect(tokenExpiry(jwt)).toBe(4102444800 * 1000);
  });

  it('sends the token to the showtimes service and reuses it', async () => {
    const calls: { url: string; auth?: string }[] = [];
    const fetchFn = jest.fn((url: string, init?: RequestInit) => {
      calls.push({ url, auth: (init?.headers as Record<string, string> | undefined)?.Authorization });
      if (url === 'https://www.ucicinemas.pt/') {
        return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(html) } as Response);
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(showtimes) } as Response);
    }) as unknown as typeof fetch;

    expect((await uci.fetchMovies(fetchFn)).length).toBe(4);
    await uci.fetchMovies(fetchFn);
    expect(calls.map((c) => c.url.split('?')[0])).toEqual([
      'https://www.ucicinemas.pt/',
      'https://vwc.example/WSVistaWebClient/ocapi/v1/showtimes/by-business-date/first',
      'https://vwc.example/WSVistaWebClient/ocapi/v1/showtimes/by-business-date/first',
    ]);
    expect(calls[1].auth).toBe(`Bearer ${jwt}`);
  });

  it('explains when the site blocks the app', async () => {
    const fetchFn = jest.fn(() => Promise.resolve({ ok: false, status: 403 } as Response));
    await expect(uci.fetchMovies(fetchFn as unknown as typeof fetch)).rejects.toThrow(
      'UCI Cinemas site returned 403',
    );
  });
});
