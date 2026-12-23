import { findBestMatch, normalizeTitle } from '../titles';

describe('normalizeTitle', () => {
  it('strips accents, punctuation and case', () => {
    expect(normalizeTitle('Amélie: O Fabuloso Destino!')).toBe('amelie o fabuloso destino');
    expect(normalizeTitle('  Spider-Man   2 ')).toBe('spider man 2');
  });
});

describe('findBestMatch', () => {
  const hits = [
    { title: 'Upgrade', releaseYear: 2018 },
    { title: 'Up', releaseYear: 2009 },
    { title: 'Dune', releaseYear: 1984 },
    { title: 'Dune: Part Two', releaseYear: 2024 },
  ];

  it('never matches a word prefix ("Up" vs "Upgrade")', () => {
    expect(findBestMatch(hits, 'Up', 2018)).toBeNull();
    expect(findBestMatch(hits, 'Up', 2009)?.title).toBe('Up');
  });

  it('requires the year (or the year before)', () => {
    expect(findBestMatch(hits, 'Dune', 2021)).toBeNull();
    expect(findBestMatch(hits, 'Dune: Part Two', 2025)?.title).toBe('Dune: Part Two');
  });

  it('prefers exact matches over partial ones', () => {
    const h = [
      { title: 'Dune', releaseYear: 2024 },
      { title: 'Dune: Part Two', releaseYear: 2024 },
    ];
    expect(findBestMatch(h, 'Dune: Part Two', 2024)?.title).toBe('Dune: Part Two');
  });

  it('accepts a hit whose title is a whole-word part of the wanted title', () => {
    const h = [{ title: 'Wicked', releaseYear: 2024 }];
    expect(findBestMatch(h, 'Wicked (Versão Original)', 2024)?.title).toBe('Wicked');
  });

  it('returns null for empty titles', () => {
    expect(findBestMatch(hits, '!!!', 2009)).toBeNull();
  });
});
