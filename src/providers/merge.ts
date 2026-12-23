import { normalizeTitle } from '../api/titles';
import type { Movie } from '../types';

/** The same film at different chains shares its original title and year. */
export function movieKey(originalTitle: string, releaseDate: Date): string {
  return `${normalizeTitle(originalTitle)}|${releaseDate.getFullYear()}`;
}

/** Portuguese title without the dubbed-version marker: "Hexe: O Reino (VP)" -> "hexe o reino". */
export function localTitleKey(movie: Movie): string {
  return normalizeTitle(movie.title ?? movie.originalTitle)
    .replace(/\b(vp|vo|dob)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const SAME_RELEASE_DAYS = 21;

/**
 * Chains don't share ids, and some (UCI) only give the Portuguese title. So
 * two entries are the same film when they share the original title and year,
 * or the Portuguese title with release dates within three weeks.
 */
export function sameFilm(a: Movie, b: Movie): boolean {
  if (a.id === b.id) return true;
  const days = Math.abs(a.releaseDate.getTime() - b.releaseDate.getTime()) / 86_400_000;
  return days <= SAME_RELEASE_DAYS && localTitleKey(a) !== '' && localTitleKey(a) === localTitleKey(b);
}

/**
 * Join catalogs from several chains into one list. Earlier catalogs win for
 * each field; later ones only fill gaps and add their listings and formats.
 */
export function mergeCatalogs(catalogs: Movie[][]): Movie[] {
  const merged: Movie[] = [];
  for (const movies of catalogs) {
    for (const movie of movies) {
      const index = merged.findIndex((m) => sameFilm(m, movie));
      if (index === -1) {
        merged.push({ ...movie, listings: [...movie.listings], formats: [...movie.formats] });
        continue;
      }
      const existing = merged[index];
      const filled = { ...existing } as Record<string, unknown>;
      for (const [key, value] of Object.entries(movie)) {
        if (filled[key] == null) filled[key] = value;
      }
      const known = new Set(existing.listings.map((l) => l.cinemaId));
      merged[index] = {
        ...(filled as unknown as Movie),
        listings: [...existing.listings, ...movie.listings.filter((l) => !known.has(l.cinemaId))],
        formats: [...new Set([...existing.formats, ...movie.formats])],
      };
    }
  }
  return merged;
}
