import { imageUrl } from '../api/images';
import { normalizeTitle } from '../api/titles';
import type { Movie } from '../types';
import { movieKey } from './merge';
import type { CinemaProvider } from './types';

const NOS_BASE = 'https://www.cinemas.nos.pt';
const CATALOG_URL = `${NOS_BASE}/graphql/execute.json/cinemas/getAllMovies`;
const CINEMA_ID = 'nos';
const CINEMA_NAME = 'NOS Cinemas';

type NosItem = Record<string, unknown>;

/** Parse NOS dates like "2026-12-10T00:00". */
function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function nested(item: NosItem, key: string, field: string): string | null {
  const value = item[key];
  return value && typeof value === 'object'
    ? str((value as Record<string, unknown>)[field])
    : null;
}

/** NOS image references come as a path or a URL, depending on the field. */
function imageRef(item: NosItem, key: string): string | null {
  const value = item[key];
  if (typeof value === 'string') return str(value);
  if (!value || typeof value !== 'object') return null;
  const ref = value as Record<string, unknown>;
  return str(ref._publishUrl) ?? str(ref._dynamicUrl) ?? str(ref.path) ?? str(ref._path);
}

/**
 * The movie's page on cinemas.nos.pt. The catalog's `detailurl` looks like
 * "/filmes/club-kid-10002062.html"; the site serves it without ".html".
 */
export function movieUrl(item: NosItem): string {
  const path = str(item.detailurl);
  if (!path) return `${NOS_BASE}/filmes`;
  return (imageUrl(path, NOS_BASE) ?? `${NOS_BASE}/filmes`).replace(/\.html$/i, '');
}

/** "155" (minutes) -> "2h35". Other formats are kept as they are. */
export function formatDuration(value: unknown): string | null {
  const text = str(typeof value === 'number' ? String(value) : value);
  if (!text || !/^\d+$/.test(text)) return text;
  const minutes = Number(text);
  if (minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
}

/** "xl vision atmos" -> "XL VISION ATMOS", "2d" -> "2D". */
function formatName(value: unknown): string | null {
  return str(value)?.toUpperCase() ?? null;
}

/** NOS lists a film once per format (2D, ATMOS, 4DX…). Prefer the plain 2D one. */
function pickPrimary(items: NosItem[]): NosItem {
  return (
    items.find((i) => String(i.format ?? '').toLowerCase() === '2d') ??
    [...items].sort((a, b) => String(a.title ?? '').length - String(b.title ?? '').length)[0]
  );
}

export function parseMovie(item: NosItem, variants: NosItem[] = [item]): Movie | null {
  const uuid = str(item.uuid);
  const originalTitle = str(item.originaltitle);
  const releaseDate = parseDate(item.releasedate);
  if (!uuid || !originalTitle || !releaseDate) return null;

  const portrait = imageUrl(imageRef(item, 'portraitimages'), NOS_BASE);
  const landscape = imageUrl(imageRef(item, 'landscapeimages'), NOS_BASE);
  const formats = [...new Set(variants.map((v) => formatName(v.format)).filter((f): f is string => !!f))].sort(
    (a, b) => Number(b === '2D') - Number(a === '2D') || a.localeCompare(b),
  );
  return {
    id: movieKey(originalTitle, releaseDate),
    originalTitle,
    title: str(item.aggregatetitle) ?? str(item.title),
    releaseDate,
    genre: str(item.genre),
    classification: str(item.classification),
    duration: formatDuration(item.duration),
    synopsis: nested(item, 'synopsis', 'plaintext') ?? str(item.synopsis),
    director: str(item.director),
    cast: str(item.cast)?.replace(/\s*,\s*/g, ', ') ?? null,
    posterUrl: portrait ?? landscape,
    backdropUrl: landscape,
    trailerUrl: imageUrl(str(item.trailer)),
    formats,
    listings: [{ cinemaId: CINEMA_ID, cinemaName: CINEMA_NAME, movieId: uuid, url: movieUrl(item) }],
  };
}

/**
 * Keep in-theater movies once each. NOS lists one entry per format, grouped
 * by `aggregatetitle` (the format-free title) and release date.
 */
export function parseCatalog(payload: unknown): Movie[] {
  const items = (payload as { data?: { movieList?: { items?: NosItem[] } } })?.data
    ?.movieList?.items;
  if (!Array.isArray(items)) throw new Error('Unexpected NOS catalog format');

  const groups = new Map<string, NosItem[]>();
  for (const item of items) {
    if (!item?.intheaters) continue;
    const title = str(item.aggregatetitle) ?? str(item.originaltitle) ?? '';
    const key = `${normalizeTitle(title)}|${String(item.releasedate ?? '').slice(0, 10)}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  const movies = new Map<string, Movie>();
  for (const group of groups.values()) {
    const movie = parseMovie(pickPrimary(group), group);
    if (movie && !movies.has(movie.id)) movies.set(movie.id, movie);
  }
  return [...movies.values()];
}

export const nos: CinemaProvider = {
  id: CINEMA_ID,
  name: CINEMA_NAME,
  async fetchMovies(fetchFn = fetch) {
    const response = await fetchFn(CATALOG_URL);
    if (!response.ok) throw new Error(`${CINEMA_NAME} returned ${response.status}`);
    return parseCatalog(await response.json());
  },
};
