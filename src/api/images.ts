/**
 * Turn an image reference into a URL Android can load: absolute (relative
 * paths resolve against `base`), https (release builds block plain http) and
 * with spaces and accents encoded.
 */
export function imageUrl(ref: string | null | undefined, base = ''): string | null {
  if (!ref) return null;
  let url = ref.startsWith('//') ? `https:${ref}` : ref;
  if (!/^https?:\/\//i.test(url)) {
    if (!base) return null;
    url = `${base}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  url = url.replace(/^http:\/\//i, 'https://');
  try {
    // Encode only what isn't encoded yet.
    return encodeURI(decodeURI(url));
  } catch {
    return encodeURI(url);
  }
}
