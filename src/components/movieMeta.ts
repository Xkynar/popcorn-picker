import type { Movie } from '../types';

export function movieMeta(movie: Movie): string {
  return [movie.genre, movie.duration, movie.classification].filter(Boolean).join(' · ');
}
