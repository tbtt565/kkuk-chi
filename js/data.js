// Loading the programme, and keeping it fresh during the conference.
//
// The app ships a slim copy of the programme (data/<edition>.json, made by tools/build-data.mjs)
// so it opens fast on conference Wi-Fi. During CHI it polls the organisers' tiny version.json
// once a minute; when the revision moves it fetches that immutable revision file, slims it on the
// phone (same code as the build script) and tells you if any of *your* sessions moved.

import { slimProgramme } from './slim.js';

export const FEED = 'https://chidigitalexperience.org/data';

// Which programme the app shows. chi2026 is the real, frozen CHI 2026 programme: the preview
// until the CHI 2027 feed goes live in April 2027 (then: DEFAULT_EDITION = 'chi2027').
export const EDITIONS = {
  chi2026: { bundled: true, live: true, note: 'Preview with the real CHI 2026 programme. CHI 2027 plugs in when its programme is published (April 2027).' },
  chi2027: { bundled: false, live: true, note: '' },
  sandbox: { bundled: true, live: true, note: 'Test feed: a synthetic, deliberately awkward programme from the organisers.' },
};
export const DEFAULT_EDITION = 'chi2026';

const LIVE_CACHE = 'kkuk-chi-live';
const liveKey = (edition, what) => `./live/${edition}/${what}.json`;

async function cacheGet(key) {
  try {
    if (!('caches' in self)) return null;
    const c = await caches.open(LIVE_CACHE);
    const r = await c.match(key);
    return r ? r.json() : null;
  } catch {
    return null;
  }
}
async function cachePut(key, value) {
  try {
    if (!('caches' in self)) return;
    const c = await caches.open(LIVE_CACHE);
    await c.put(key, new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } }));
  } catch {
    /* storage full or blocked: we just keep it in memory */
  }
}

async function fetchJson(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

/** The newest programme we have: a cached live revision, else the bundled file, else the live feed. */
export async function loadProgramme(edition) {
  const cfg = EDITIONS[edition] || EDITIONS[DEFAULT_EDITION];
  const cached = await cacheGet(liveKey(edition, 'programme'));
  let bundled = null;
  if (cfg.bundled) {
    try {
      bundled = await fetchJson(`./data/${edition}.json`);
    } catch {
      /* offline and not cached yet */
    }
  }
  if (cached && (!bundled || cached.revision > bundled.revision)) return cached;
  if (bundled) return bundled;
  return (await fetchLatest(edition)).programme;
}

let abstractsMemo = {};
export async function loadAbstracts(programme) {
  const ed = programme.edition;
  if (abstractsMemo[ed]?.revision === programme.revision) return abstractsMemo[ed].data;
  let data = await cacheGet(liveKey(ed, 'abstracts'));
  if (!data || data.__revision !== programme.revision) {
    try {
      data = await fetchJson(`./data/${ed}-abstracts.json`);
    } catch {
      data = data || {};
    }
  }
  abstractsMemo[ed] = { revision: programme.revision, data };
  return data;
}

async function fetchVersion(edition) {
  return fetchJson(`${FEED}/${edition}/version.json?t=${Date.now()}`, { cache: 'no-store' });
}

async function fetchLatest(edition, version = null) {
  const v = version || (await fetchVersion(edition));
  const feed = await fetchJson(v.revision_url); // immutable: safe to cache forever
  const { programme, abstracts } = slimProgramme(feed, { edition, revision: v.revision });
  programme.generatedAt = v.generated_at;
  abstracts.__revision = v.revision;
  await cachePut(liveKey(edition, 'programme'), programme);
  await cachePut(liveKey(edition, 'abstracts'), abstracts);
  abstractsMemo[edition] = { revision: v.revision, data: abstracts };
  return { programme, abstracts };
}

/** What changed for the sessions you picked: time or room. */
export function diffPicked(oldP, newP, pickedIds) {
  const before = new Map(oldP.sessions.map((s) => [s.id, s]));
  const after = new Map(newP.sessions.map((s) => [s.id, s]));
  const changes = [];
  for (const id of pickedIds.map(Number)) {
    const a = before.get(id);
    const b = after.get(id);
    if (!a) continue;
    if (!b) changes.push({ id, kind: 'removed', name: a.n });
    else if (a.s !== b.s || a.e !== b.e) changes.push({ id, kind: 'time', name: b.n });
    else if (a.r !== b.r) changes.push({ id, kind: 'room', name: b.n, room: newP.rooms[b.r] || '' });
  }
  return changes;
}

/**
 * Poll version.json (with a unique ?t= so no cache answers) once a minute while the page is
 * visible. Calls onUpdate(newProgramme) when a newer revision has been fetched and slimmed.
 * Calls onCheck({ revision, at }) after every successful check, so the UI can show freshness.
 */
export function watchLive(edition, getCurrent, onUpdate, onCheck, everyMs = 60000) {
  const cfg = EDITIONS[edition];
  if (!cfg?.live) return () => {};
  let busy = false;
  let timer = null;
  const tick = async () => {
    if (busy || document.visibilityState !== 'visible' || !navigator.onLine) return;
    busy = true;
    try {
      const v = await fetchVersion(edition);
      onCheck?.({ revision: v.revision, at: Date.now() });
      if (v.revision > (getCurrent()?.revision || 0)) {
        const { programme } = await fetchLatest(edition, v);
        onUpdate(programme);
      }
    } catch {
      /* offline or feed hiccup: try again next minute */
    } finally {
      busy = false;
    }
  };
  tick();
  timer = setInterval(tick, everyMs);
  const onVis = () => document.visibilityState === 'visible' && tick();
  document.addEventListener('visibilitychange', onVis);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVis);
  };
}
