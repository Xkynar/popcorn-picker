/** Where a movie is showing: one entry per cinema chain. */
export interface Listing {
  /** Provider id, e.g. "nos". */
  cinemaId: string;
  /** Display name, e.g. "NOS Cinemas". */
  cinemaName: string;
  /** The movie's id at that cinema. */
  movieId: string;
  /** The movie's page on the cinema's site, if known. */
  url: string | null;
}

/** A movie in theaters, merged across cinema chains. */
export interface Movie {
  /** Stable id across chains (normalized original title + year). */
  id: string;
  originalTitle: string;
  /** Local (Portuguese) title, when the cinema has one. */
  title: string | null;
  releaseDate: Date;
  genre: string | null;
  classification: string | null;
  duration: string | null;
  synopsis: string | null;
  director: string | null;
  cast: string | null;
  posterUrl: string | null;
  /** Wide image, for the hero card and detail page. */
  backdropUrl: string | null;
  trailerUrl: string | null;
  /** Screen formats it's showing in, e.g. ["2D", "ATMOS", "4DX"]. */
  formats: string[];
  listings: Listing[];
}

/** Rotten Tomatoes scores for a movie. */
export interface Rating {
  criticsScore: number | null;
  audienceScore: number | null;
  certifiedFresh: boolean;
  url: string;
  /** Rotten Tomatoes poster, used when the cinema has none or it fails to load. */
  posterUrl: string | null;
}

export interface MovieWithRating {
  movie: Movie;
  rating: Rating | null;
}
