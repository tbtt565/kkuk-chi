// Turns the official CHI programme feed (schemeVersion 7) into the small shape the app uses.
// Shared by the build script (Node) and the browser (live updates), so both always agree.
//
// Output:
//   programme: { v, edition, revision, conf, types, rooms, slots, sessions, contents }
//   abstracts: { [contentId]: text }   (kept separate: it is most of the bytes)

const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x) => (typeof x === 'string' ? x.trim() : '');

function personName(p) {
  if (!p) return '';
  return [str(p.firstName), str(p.middleInitial), str(p.lastName)].filter(Boolean).join(' ');
}

export function slimProgramme(feed, { edition = '', revision = 0 } = {}) {
  const c = feed.conference || {};
  const conf = {
    name: str(c.fullName) || 'ACM CHI',
    short: `${str(c.shortName) || 'CHI'} ${c.year || ''}`.trim(),
    year: c.year || null,
    location: str(c.location),
    url: str(c.url),
    a11y: str(c.accessibilityFaqUrl),
    tzOffset: Number.isFinite(c.timeZoneOffset) ? c.timeZoneOffset : 0, // minutes east of UTC
    tzName: str(c.timeZoneName),
    start: c.startDate || null,
    end: c.endDate || null,
  };

  const types = {};
  for (const t of arr(feed.contentTypes)) {
    types[t.id] = { n: str(t.displayName) || str(t.name) || 'Other', c: str(t.color) || '' };
  }

  const rooms = {};
  for (const r of arr(feed.rooms)) rooms[r.id] = str(r.name);

  const slots = {};
  for (const t of arr(feed.timeSlots)) {
    if (t && t.startDate && t.endDate) slots[t.id] = { s: t.startDate, e: t.endDate, k: str(t.type) };
  }

  const people = new Map();
  for (const p of arr(feed.people)) people.set(p.id, personName(p));

  const contents = {};
  const abstracts = {};
  for (const x of arr(feed.contents)) {
    if (!x || x.isBreak) continue;
    const authors = arr(x.authors).map((a) => people.get(a && a.personId)).filter(Boolean);
    const firstAff = arr(arr(x.authors)[0]?.affiliations)[0];
    const doi = x.addons?.doi?.url || '';
    const award = x.award === 'BEST_PAPER' ? 'B' : x.award === 'HONORABLE_MENTION' ? 'H' : undefined;
    const item = { ti: str(x.title) || 'Untitled', t: x.typeId, a: authors };
    if (firstAff && str(firstAff.institution)) item.af = str(firstAff.institution);
    if (doi) item.doi = doi;
    if (award) item.aw = award;
    const kw = [...arr(x.keywords), ...arr(x.tags)].map(str).filter(Boolean);
    if (kw.length) item.k = [...new Set(kw)];
    contents[x.id] = item;
    const ab = str(x.abstract);
    if (ab) abstracts[x.id] = ab;
  }

  const sessions = [];
  for (const s of arr(feed.sessions)) {
    const slot = slots[s.timeSlotId];
    if (!slot) continue; // not on the timetable
    const out = {
      id: s.id,
      n: str(s.name) || 'Untitled session',
      t: s.typeId,
      r: s.roomId ?? null,
      s: slot.s,
      e: slot.e,
      c: arr(s.contentIds).filter((id) => contents[id]),
    };
    const d = str(s.description);
    if (d) out.d = d;
    sessions.push(out);
  }
  sessions.sort((a, b) => a.s - b.s || a.n.localeCompare(b.n));

  return {
    programme: { v: 1, edition, revision, conf, types, rooms, slots, sessions, contents },
    abstracts,
  };
}
