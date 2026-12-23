/** Lowercase, strip accents and punctuation so titles can be compared. */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export interface TitleCandidate {
  title?: string | null;
  releaseYear?: number | null;
}

/**
 * Pick the search hit that best matches `name` released in `year`.
 *
 * Exact (normalized) title matches win over partial ones, and the release
 * year wins over the previous year: festival premieres are often listed a
 * year before their theatrical release in Portugal. Partial matches only
 * count whole words, so "Up" never matches "Upgrade".
 */
export function findBestMatch<T extends TitleCandidate>(
  hits: T[],
  name: string,
  year: number,
): T | null {
  const wanted = normalizeTitle(name);
  if (!wanted) return null;

  const exact = (title: string) => title === wanted;
  const partial = (title: string) => ` ${wanted} `.includes(` ${title} `);

  for (const matches of [exact, partial]) {
    for (const candidateYear of [year, year - 1]) {
      const hit = hits.find((h) => {
        const title = normalizeTitle(h.title ?? '');
        return title !== '' && h.releaseYear === candidateYear && matches(title);
      });
      if (hit) return hit;
    }
  }
  return null;
}
