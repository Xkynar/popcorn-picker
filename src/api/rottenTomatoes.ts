import type { Rating } from '../types';
import { imageUrl } from './images';
import { findBestMatch } from './titles';

// Public search key used by rottentomatoes.com itself.
const ALGOLIA_URL = 'https://79frdp12pn-dsn.algolia.net/1/indexes/*/queries';
const HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
  'x-algolia-agent': 'Algolia for JavaScript (4.14.3); Browser (lite)',
  'x-algolia-api-key': '175588f6e5f8319b27702e4cc4013561',
  'x-algolia-application-id': '79FRDP12PN',
};

interface RtHit {
  title?: string;
  releaseYear?: number;
  vanity?: string;
  posterImageUrl?: string | null;
  rottenTomatoes?: {
    criticsScore?: number | null;
    audienceScore?: number | null;
    certifiedFresh?: boolean;
  };
}

export function extractHits(data: unknown): RtHit[] {
  const results = (data as { results?: { index?: string; hits?: RtHit[] }[] })?.results;
  return results?.find((r) => r.index === 'content_rt')?.hits ?? [];
}

export function toRating(hit: RtHit): Rating {
  const rt = hit.rottenTomatoes ?? {};
  return {
    criticsScore: rt.criticsScore ?? null,
    audienceScore: rt.audienceScore ?? null,
    certifiedFresh: rt.certifiedFresh ?? false,
    url: `https://www.rottentomatoes.com/m/${hit.vanity}`,
    posterUrl: hit.posterImageUrl ? imageUrl(hit.posterImageUrl) : null,
  };
}

/** Look up a movie's scores. Returns null when there is no confident match. */
export async function fetchRating(
  title: string,
  year: number,
  fetchFn: typeof fetch = fetch,
): Promise<Rating | null> {
  const response = await fetchFn(ALGOLIA_URL, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({
      requests: [
        {
          indexName: 'content_rt',
          query: title,
          params: 'filters=isEmsSearchable=1&hitsPerPage=20',
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Rotten Tomatoes returned ${response.status}`);
  const hit = findBestMatch(extractHits(await response.json()), title, year);
  return hit ? toRating(hit) : null;
}
