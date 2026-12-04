// Everything personal lives in this browser's localStorage, per edition. No accounts, no server.
//   picks:  { [sessionId]: { why?, wildcard?, at } }   sessions you kkuk'd (planned)
//   stamps: { [sessionId]: at }                        sessions you were actually at
//   prefs:  { interests, pace, days, name, profile }   profile = the card your AI wrote
//   people: { [cardKey]: { profile, ids, at, hi? } }   cards you collected; hi = { before, after } (Hi check)
//   ledger: [{ at, what, to }]                         what left this phone (kept only here)

const KEY = (edition) => `kkuk-chi:v1:${edition}`;

function blank() {
  return { picks: {}, stamps: {}, people: {}, ledger: [], prefs: { interests: '', pace: 'balanced', days: [], name: '', profile: null }, aiNote: '' };
}

export function load(edition) {
  try {
    const raw = localStorage.getItem(KEY(edition));
    if (!raw) return blank();
    const v = JSON.parse(raw);
    const b = blank();
    return { ...b, ...v, prefs: { ...b.prefs, ...(v.prefs || {}) } };
  } catch {
    return blank();
  }
}

export function save(edition, state) {
  try {
    localStorage.setItem(KEY(edition), JSON.stringify(state));
    return true;
  } catch {
    return false; // private mode or full: the app still works for this visit
  }
}

export function forget(edition) {
  try {
    localStorage.removeItem(KEY(edition));
  } catch {
    /* nothing to do */
  }
}
