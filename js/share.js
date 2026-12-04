// Share a plan as a link, with no server: the session ids ride in the URL itself.
// ids are sorted, delta-encoded and written in base 36, so 20 sessions fit in ~80 characters.

export function encodeIds(ids) {
  const sorted = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  let prev = 0;
  return sorted
    .map((n) => {
      const d = n - prev;
      prev = n;
      return d.toString(36);
    })
    .join('.');
}

export function decodeIds(text) {
  const out = [];
  let prev = 0;
  for (const part of String(text || '').split('.')) {
    if (!/^[0-9a-z]{1,8}$/.test(part)) continue;
    prev += parseInt(part, 36);
    out.push(prev);
  }
  return out;
}

/** #/p/<edition>/<ids>?n=<name> */
export function shareHash(edition, ids, name = '') {
  const n = name.trim().slice(0, 30);
  return `#/p/${encodeURIComponent(edition)}/${encodeIds(ids)}${n ? `?n=${encodeURIComponent(n)}` : ''}`;
}

export function shareUrl(location, edition, ids, name) {
  const base = `${location.origin}${location.pathname}`;
  return base + shareHash(edition, ids, name);
}
