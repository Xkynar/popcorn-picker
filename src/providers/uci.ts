import type { Movie } from '../types';
import { movieKey } from './merge';
import type { CinemaProvider } from './types';

/**
 * UCI Cinemas Portugal. Its site reads showtimes from a Vista "OCAPI" service
 * that needs no login; one call returns today's showtimes for the chosen
 * cinemas plus the films, genres, ratings and cast they reference.
 */
const SITE_BASE = 'https://www.ucicinemas.pt';
const MEDIA = 'https://vwc.ucicinemas.pt/CDN/media/entity/get';
const CINEMA_ID = 'uci';
const CINEMA_NAME = 'UCI Cinemas';

/** UCI cinemas in Portugal (Vista site ids). */
export const UCI_SITES: Record<string, string> = {
  '075': 'UCI Arrábida 20',
  '077': 'UCI El Corte Inglés',
  '121': 'UCI UBBO',
};

interface Text {
  text?: string | null;
}
interface UciFilm {
  id: string;
  title?: Text;
  synopsis?: Text;
  shortSynopsis?: Text;
  censorRatingId?: string | null;
  releaseDate?: string | null;
  runtimeInMinutes?: number | null;
  trailerUrl?: string | null;
  castAndCrew?: { castAndCrewMemberId: string; roles: string[] }[];
  genreIds?: string[];
}
interface UciShowtime {
  filmId: string;
  siteId: string;
  attributeIds?: string[];
}
interface UciResponse {
  showtimes?: UciShowtime[];
  relatedData?: {
    films?: UciFilm[];
    genres?: { id: string; name?: Text }[];
    censorRatings?: { id: string; classification?: Text }[];
    castAndCrew?: { id: string; name?: { givenName?: string | null; familyName?: string | null } }[];
    attributes?: { id: string; name?: Text; shortName?: Text }[];
  };
}

const text = (t?: Text | null) => t?.text?.trim() || null;

function lookup<T extends { id: string }>(items: T[] | undefined): Map<string, T> {
  return new Map((items ?? []).map((i) => [i.id, i]));
}

function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  return h ? `${h}h${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

/** The film's page, e.g. /filmes/dune-duna-parte-tres/HO00003687/ */
export function uciFilmUrl(id: string, title: string): string {
  return `${SITE_BASE}/filmes/${slugify(title)}/${id}/`;
}

/** Vista's standard poster endpoint (same CDN the site uses for its icons). */
export function uciPosterUrl(id: string): string {
  return `${MEDIA}/FilmPosterGraphic/${id}?referenceScheme=HeadOffice`;
}

export function parseShowtimes(payload: unknown): Movie[] {
  const data = payload as UciResponse;
  const films = data?.relatedData?.films;
  if (!Array.isArray(films) || !Array.isArray(data.showtimes)) {
    throw new Error('Unexpected UCI showtimes format');
  }
  const genres = lookup(data.relatedData?.genres);
  const ratings = lookup(data.relatedData?.censorRatings);
  const people = lookup(data.relatedData?.castAndCrew);
  const attributes = lookup(data.relatedData?.attributes);

  const showing = new Map<string, Set<string>>();
  for (const s of data.showtimes) {
    const formats = showing.get(s.filmId) ?? new Set<string>();
    for (const a of s.attributeIds ?? []) {
      const attr = attributes.get(a);
      const name = text(attr?.shortName)?.replace(/\.$/, '') ?? text(attr?.name);
      if (name) formats.add(name.toUpperCase());
    }
    showing.set(s.filmId, formats);
  }

  const name = (id: string) => {
    const n = people.get(id)?.name;
    return [n?.givenName, n?.familyName].filter(Boolean).join(' ').trim() || null;
  };
  const withRole = (film: UciFilm, role: string) =>
    (film.castAndCrew ?? [])
      .filter((c) => c.roles.includes(role))
      .map((c) => name(c.castAndCrewMemberId))
      .filter((n): n is string => !!n)
      .join(', ') || null;

  const movies: Movie[] = [];
  for (const film of films) {
    const title = text(film.title);
    const releaseDate = film.releaseDate ? new Date(`${film.releaseDate}T00:00`) : null;
    if (!film.id || !title || !releaseDate || Number.isNaN(releaseDate.getTime())) continue;
    if (!showing.has(film.id)) continue;
    movies.push({
      id: movieKey(title, releaseDate),
      // UCI only has the Portuguese title.
      originalTitle: title,
      title,
      releaseDate,
      genre: (film.genreIds ?? []).map((g) => text(genres.get(g)?.name)).filter(Boolean).join(', ') || null,
      classification: text(ratings.get(film.censorRatingId ?? '')?.classification),
      duration: formatRuntime(film.runtimeInMinutes),
      synopsis: text(film.synopsis) ?? text(film.shortSynopsis),
      director: withRole(film, 'Director'),
      cast: withRole(film, 'Actor'),
      posterUrl: uciPosterUrl(film.id),
      backdropUrl: null,
      trailerUrl: film.trailerUrl?.trim() || null,
      formats: [...(showing.get(film.id) ?? [])].sort(),
      listings: [
        { cinemaId: CINEMA_ID, cinemaName: CINEMA_NAME, movieId: film.id, url: uciFilmUrl(film.id, title) },
      ],
    });
  }
  return movies;
}

/**
 * Every ucicinemas.pt page embeds an anonymous, ~12-hour access token for the
 * showtimes service: "api":{"apiUrl":"…","authToken":"<JWT>"}. Read it from
 * the home page and reuse it until shortly before it expires.
 */
let cachedToken: { value: string; apiUrl: string; expiresAt: number } | null = null;

export function extractToken(html: string): { value: string; apiUrl: string } | null {
  const token = html.match(/"authToken"\s*:\s*"([^"]+)"/);
  if (!token) return null;
  const apiUrl = html.match(/"apiUrl"\s*:\s*"([^"]+)"/)?.[1] ?? 'https://vwc.ucicinemas.pt/WSVistaWebClient';
  return { value: token[1], apiUrl: apiUrl.replace(/\/$/, '') };
}

/** JWT expiry in ms, or one hour from now if it can't be read. */
export function tokenExpiry(jwt: string, now = Date.now()): number {
  try {
    const payload = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))).exp;
    if (typeof exp === 'number') return exp * 1000;
  } catch {
    // fall through
  }
  return now + 60 * 60 * 1000;
}

async function getToken(fetchFn: typeof fetch): Promise<{ value: string; apiUrl: string }> {
  if (cachedToken && cachedToken.expiresAt - 5 * 60 * 1000 > Date.now()) return cachedToken;
  const response = await fetchFn(`${SITE_BASE}/`, { headers: { Accept: 'text/html' } });
  if (!response.ok) throw new Error(`${CINEMA_NAME} site returned ${response.status}`);
  const token = extractToken(await response.text());
  if (!token) throw new Error(`${CINEMA_NAME}: no access token on the site`);
  cachedToken = { ...token, expiresAt: tokenExpiry(token.value) };
  return token;
}

/** For tests. */
export function resetUciToken() {
  cachedToken = null;
}

export const uci: CinemaProvider = {
  id: CINEMA_ID,
  name: CINEMA_NAME,
  async fetchMovies(fetchFn = fetch) {
    const token = await getToken(fetchFn);
    const sites = Object.keys(UCI_SITES)
      .map((s) => `siteIds=${s}`)
      .join('&');
    const response = await fetchFn(`${token.apiUrl}/ocapi/v1/showtimes/by-business-date/first?${sites}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token.value}`,
        Origin: SITE_BASE,
        Referer: `${SITE_BASE}/`,
      },
    });
    if (response.status === 401) resetUciToken();
    if (!response.ok) throw new Error(`${CINEMA_NAME} returned ${response.status}`);
    return parseShowtimes(await response.json());
  },
};
