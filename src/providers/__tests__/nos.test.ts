import { imageUrl } from '../../api/images';
import { formatDuration, movieUrl, nos, parseCatalog, parseMovie } from '../nos';
import catalog from './fixtures/nos-catalog.json';

describe('parseCatalog (real NOS data)', () => {
  const movies = parseCatalog(catalog);
  const byTitle = (t: string) => movies.find((m) => m.originalTitle === t)!;

  it('keeps in-theater films once each, merging their formats', () => {
    expect(movies.map((m) => m.originalTitle).sort()).toEqual([
      'Club Kid',
      'Hexe',
      'The Hunger Games - Sunrise on the Reaping',
    ]);
    const hunger = byTitle('The Hunger Games - Sunrise on the Reaping');
    expect(hunger.title).toBe('The Hunger Games - Amanhecer na Ceifa');
    expect(hunger.formats).toEqual(
      expect.arrayContaining(['2D', '4DX', 'ATMOS', 'SCREENX ATMOS', 'XVISION ATMOS']),
    );
  });

  it('links to the 2D entry\'s page on the NOS site', () => {
    expect(byTitle('Club Kid').listings[0].url).toBe(
      'https://www.cinemas.nos.pt/filmes/club-kid-10002062',
    );
    expect(byTitle('The Hunger Games - Sunrise on the Reaping').listings[0].url).toBe(
      'https://www.cinemas.nos.pt/filmes/the-hunger-games---amanhecer-na-ceifa-10002034',
    );
  });

  it('turns protocol-relative CDN images into https URLs', () => {
    expect(byTitle('Club Kid').posterUrl).toMatch(/^https:\/\/cdn\.nos\.pt\/cinemas\/movies\/files\/700x1000\//);
    expect(byTitle('The Hunger Games - Sunrise on the Reaping').backdropUrl).toMatch(/^https:\/\/cdn\.nos\.pt\/.*1080x576/);
  });

  it('formats the runtime and keeps the details', () => {
    const club = byTitle('Club Kid');
    expect(club.duration).toBe('2h02');
    expect(club.classification).toBe('M16');
    expect(club.synopsis).toBeTruthy();
    expect(club.trailerUrl).toMatch(/^https:\/\/www\.youtube\.com\//);
  });
});

describe('parseCatalog', () => {
  it('throws on an unexpected payload', () => {
    expect(() => parseCatalog({ data: null })).toThrow();
  });

  it('skips items without the required fields', () => {
    expect(parseMovie({ uuid: 'x', originaltitle: 'X', releasedate: 'garbage' })).toBeNull();
  });

  it('reports HTTP errors', async () => {
    const fetchFn = jest.fn(() => Promise.resolve({ ok: false, status: 503 } as Response));
    await expect(nos.fetchMovies(fetchFn as unknown as typeof fetch)).rejects.toThrow(
      'NOS Cinemas returned 503',
    );
  });
});

describe('formatDuration / movieUrl', () => {
  it('formats minutes', () => {
    expect(formatDuration('155')).toBe('2h35');
    expect(formatDuration('45')).toBe('45 min');
    expect(formatDuration('1h30')).toBe('1h30');
    expect(formatDuration(null)).toBeNull();
  });

  it('falls back to the films list without a detail URL', () => {
    expect(movieUrl({})).toBe('https://www.cinemas.nos.pt/filmes');
  });
});

describe('imageUrl', () => {
  it('makes URLs absolute, https and encoded', () => {
    const base = 'https://www.cinemas.nos.pt';
    expect(imageUrl('/content/dam/A Movie.jpg', base)).toBe(
      'https://www.cinemas.nos.pt/content/dam/A%20Movie.jpg',
    );
    expect(imageUrl('http://cdn.x/p.jpg')).toBe('https://cdn.x/p.jpg');
    expect(imageUrl('//cdn.x/p.jpg')).toBe('https://cdn.x/p.jpg');
    expect(imageUrl('https://cdn.x/A%20B.jpg')).toBe('https://cdn.x/A%20B.jpg');
    expect(imageUrl('/relative.jpg')).toBeNull();
    expect(imageUrl(null)).toBeNull();
  });
});
