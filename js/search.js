// On-device relevance ranking. Nothing typed here ever leaves the phone.
// A light TF-IDF over each session's own text: session name, talk titles, keywords,
// author names and (once loaded) abstracts. Good enough to shrink 450 sessions to a
// shortlist that fits in one AI prompt.

const STOP = new Set(
  'a an and are as at be but by for from has have i in into is it its of on or our that the their this to was we with you your my me about using use based towards toward via how what why who new study studies research paper papers human computer interaction hci chi'.split(
    ' ',
  ),
);

export function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem);
}

// Tiny English stemmer: enough so "agents"/"agent" and "designing"/"design" meet.
function stem(w) {
  if (w.length > 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 6 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 5 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** Build an index once per programme (+ abstracts when they arrive). */
export function buildIndex(programme, abstracts = null) {
  const docs = new Map(); // sessionId -> Map(term -> weight)
  const df = new Map();
  for (const s of programme.sessions) {
    const tf = new Map();
    const add = (text, w) => {
      for (const t of tokens(text)) tf.set(t, (tf.get(t) || 0) + w);
    };
    add(s.n, 3);
    if (s.d) add(s.d, 1);
    for (const id of s.c) {
      const c = programme.contents[id];
      if (!c) continue;
      add(c.ti, 2);
      if (c.k) add(c.k.join(' '), 2);
      if (abstracts && abstracts[id]) add(abstracts[id], 0.4);
    }
    docs.set(s.id, tf);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  return { docs, df, n: programme.sessions.length, withAbstracts: !!abstracts };
}

/** Score every session against free text. Returns Map(sessionId -> score), only > 0. */
export function score(index, query) {
  const q = [...new Set(tokens(query))];
  const out = new Map();
  if (!q.length) return out;
  for (const [id, tf] of index.docs) {
    let s = 0;
    for (const t of q) {
      const f = tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + index.n / (index.df.get(t) || 1));
      s += (f / (f + 2)) * idf; // saturating term frequency
    }
    if (s > 0) out.set(id, s);
  }
  return out;
}

/** Plain substring filter for the Browse search box (titles, authors, rooms). */
export function matchesText(programme, s, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (s.n.toLowerCase().includes(needle)) return true;
  const room = programme.rooms[s.r];
  if (room && room.toLowerCase().includes(needle)) return true;
  for (const id of s.c) {
    const c = programme.contents[id];
    if (!c) continue;
    if (c.ti.toLowerCase().includes(needle)) return true;
    if (c.a.some((a) => a.toLowerCase().includes(needle))) return true;
    if (c.af && c.af.toLowerCase().includes(needle)) return true;
  }
  return false;
}
