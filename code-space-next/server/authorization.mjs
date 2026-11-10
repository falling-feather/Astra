import { createHash, timingSafeEqual } from 'node:crypto';

export function matchesBasicAuth(header, password) {
  if (!password || !header?.startsWith('Basic ')) return false;
  const actual = Buffer.from(header.slice(6), 'base64');
  const expected = Buffer.from(`astra:${password}`);
  const hash = (value) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(actual), hash(expected));
}
