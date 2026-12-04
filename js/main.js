// Kkuk for CHI: the app. Plain ES modules, no build step, no framework, no tracking.
import { esc, dayKey, hm, dayLabel, overlaps, plural, shortAuthors } from './util.js';
import { buildIndex, score, matchesText } from './search.js';
import { shortlist, buildPrompt, parseReply, PACES } from './ai.js';
import { decodeIds } from './share.js';
import { buildIcs } from './ics.js';
import * as store from './store.js';
import { loadProgramme, loadAbstracts, watchLive, diffPicked, EDITIONS, DEFAULT_EDITION } from './data.js';
import { kkukiSvg, ringSvg, stampSvg } from './kkuki.js';
import { profilePrompt, parseProfile, cleanProfile, encodeCard, decodeCard, cardKey, inCommon, meetPrompt, recapPrompt } from './card.js';
import qrcode from '../vendor/qrcode.js';
import { badgeTest, adviceFor, EXPIRY, expiryDay } from './guard.js';
import { COMFORT, LANGUAGES, comfortRules as baseRules } from './comfort.js';
import { bubble, hiSummary, HI_SCALE } from './insight.js';
const comfortRules = (keys, kind) => baseRules(keys, kind, app.state.prefs.lang);

const $ = (sel, el = document) => el.querySelector(sel);
const main = $('#main');

const app = {
  edition: DEFAULT_EDITION,
  programme: null,
  byId: new Map(),
  state: null,
  index: null,
  scores: new Map(),
  live: null,
  aiReply: null, // last parsed AI answer waiting for confirmation
  browseOpen: new Set(), // time slots the user expanded
};

// ---------- state ----------
function persist() {
  store.save(app.edition, app.state);
  updateBadge();
}
const picked = (id) => !!app.state.picks[id];
const pickedIds = () => Object.keys(app.state.picks).map(Number).filter((id) => app.byId.has(id));
function setProgramme(p) {
  app.programme = p;
  app.byId = new Map(p.sessions.map((s) => [s.id, s]));
  app.index = null;
  refreshScores();
}
function ensureIndex() {
  if (!app.index) app.index = buildIndex(app.programme, null);
  return app.index;
}
// What Kkuk matches sessions against: your card (written by your AI) plus anything you typed.
function interestText() {
  const p = app.state?.prefs || {};
  const prof = p.profile || {};
  return [p.interests, prof.interests, (prof.tags || []).join(', '), prof.tagline].filter(Boolean).join('\n');
}
function refreshScores() {
  const q = interestText();
  app.scores = q.trim() && app.programme ? score(ensureIndex(), q) : new Map();
}
// Abstracts make matching much better; fetch them once, quietly, after first paint.
async function upgradeIndexWithAbstracts() {
  if (app.index?.withAbstracts) return;
  const abs = await loadAbstracts(app.programme);
  app.index = buildIndex(app.programme, abs);
  refreshScores();
}

const tz = () => app.programme.conf.tzOffset;
const typeOf = (s) => app.programme.types[s.t] || { n: 'Session', c: '' };
const roomOf = (s) => app.programme.rooms[s.r] || 'Room to be announced';
const isMatch = (s) => {
  const sc = app.scores.get(s.id) || 0;
  return sc > 0 && sc >= topScoreCut();
};
let cutCache = { key: null, v: Infinity };
function topScoreCut() {
  // "Matches you" = roughly your top 12% of sessions, so the badge stays meaningful.
  if (cutCache.key === app.scores) return cutCache.v;
  const vals = [...app.scores.values()].sort((a, b) => b - a);
  const v = vals.length ? vals[Math.min(vals.length - 1, Math.max(4, Math.round(app.programme.sessions.length * 0.12)))] || vals[vals.length - 1] : Infinity;
  cutCache = { key: app.scores, v };
  return v;
}

function days() {
  const set = new Set(app.programme.sessions.map((s) => dayKey(s.s, tz())));
  return [...set].sort();
}

// ---------- small pieces ----------
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
function updateBadge() {
  const n = pickedIds().length;
  const b = $('#plan-count');
  b.textContent = n ? String(n) : '';
  b.hidden = !n;
}

function kkukButton(s, size = '') {
  const on = picked(s.id);
  return `<button type="button" class="kkuk ${size} ${on ? 'on' : ''}" data-act="kkuk" data-id="${s.id}" aria-pressed="${on}" aria-label="${on ? 'Remove from my plan' : 'Add to my plan'}: ${esc(s.n)}">
    <span class="kkuk-dot" aria-hidden="true">꾹</span><span class="kkuk-txt">${on ? 'In plan' : 'Kkuk'}</span></button>`;
}

function badges(s) {
  const out = [];
  const aw = s.c.map((id) => app.programme.contents[id]?.aw).filter(Boolean);
  if (aw.includes('B')) out.push('<span class="badge best">Best paper</span>');
  else if (aw.length) out.push('<span class="badge hm">Award</span>');
  if (isMatch(s)) out.push('<span class="badge match">Matches you</span>');
  if (app.state.stamps[s.id]) out.push('<span class="badge stamped">Stamped</span>');
  return out.join('');
}

function sessionRow(s, { why = '', wildcard = false, showTime = false, showKkuk = true } = {}) {
  const t = typeOf(s);
  return `<li class="srow ${picked(s.id) ? 'is-picked' : ''}">
    <a class="srow-main" href="#/s/${s.id}">
      <span class="type" style="--type:${esc(t.c || '#8a94c7')}">${esc(t.n)}</span>
      ${showTime ? `<span class="time num">${dayLabel(dayKey(s.s, tz()))} · ${hm(s.s, tz())}–${hm(s.e, tz())}</span>` : ''}
      <span class="title">${esc(s.n)}</span>
      <span class="meta">${esc(roomOf(s))}${s.c.length ? ` · ${plural(s.c.length, 'talk')}` : ''}</span>
      ${why ? `<span class="why">${wildcard ? '<b>Wildcard · </b>' : ''}${esc(why)}</span>` : ''}
      <span class="badges">${badges(s)}</span>
    </a>
    ${showKkuk ? kkukButton(s) : ''}
  </li>`;
}

function footer() {
  const c = app.programme.conf;
  return `<footer class="foot">
    <p>Programme data © ACM ${esc(c.short)}, licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener">CC BY-NC-SA 4.0</a>.</p>
    <p><a href="#/about">About, privacy &amp; data</a>${c.a11y ? ` · <a href="${esc(c.a11y)}" rel="noopener" target="_blank">Venue accessibility</a>` : ''} · No account, no tracking: your plan stays on this device.</p>
  </footer>`;
}

function editionNote() {
  const note = EDITIONS[app.edition]?.note;
  return note ? `<p class="note" role="note">${esc(note)}</p>` : '';
}

// ---------- views ----------
function comfortChips(compact = false) {
  const on = app.state.prefs.comfort || [];
  return `<fieldset class="chips comfort ${compact ? 'compact' : ''}"><legend class="sr">Make it work for me</legend>
    ${Object.entries(COMFORT)
      .map(([k, v]) => `<label class="chip"><input type="checkbox" name="comfort" value="${k}" ${on.includes(k) ? 'checked' : ''}><span>${esc(v.label)}</span></label>`)
      .join('')}
  </fieldset>
  <label class="sel lang-sel">My language <select name="lang">${LANGUAGES.map((l) => `<option value="${esc(l)}" ${(app.state.prefs.lang || 'English') === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
  <p class="fine">${app.state.prefs.lang && app.state.prefs.lang !== 'English' ? `Your AI will answer in ${esc(app.state.prefs.lang)}, and write openers in English with a ${esc(app.state.prefs.lang)} translation. Your card stays in English, with “Happy to chat in”.` : 'Kkuk’s screens are in English, but your AI can answer in your language.'}</p>`;
}

function ledgerSummary() {
  const n = (app.state.ledger || []).length;
  return n ? `<b class="num">${n}</b> ${n === 1 ? 'thing' : 'things'} left this phone, all by your choice.` : 'Nothing has left this phone yet.';
}

function viewHome() {
  const c = app.programme.conf;
  const ids = pickedIds();
  const d = days();
  const maxParallel = Math.max(...countBySlot().values());
  const now = Date.now();
  const mine = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s);
  const next = mine.find((s) => s.e > now) || mine[0];
  const stamped = ids.filter((id) => app.state.stamps[id]).length;
  const prof = app.state.prefs.profile;
  const nPeople = Object.keys(app.state.people || {}).length;
  return `
  <header class="hero">
    <div class="hero-ring" aria-hidden="true">${ringSvg()}</div>
    <div class="hero-text">
      <p class="eyebrow">Kkuk for ${esc(c.short)}</p>
      <h1>Your AI already knows you.</h1>
      <p class="hero-sub">Let it introduce you, plan your week, and meet other people’s AIs before you do.</p>
    </div>
    <div class="hero-kkuki">${kkukiSvg(ids.length ? 'happy' : 'basic', 'tie', 86)}</div>
  </header>
  ${editionNote()}
  ${!prof && !app.state.demo ? `<div class="demo-cta"><button type="button" class="btn primary wide" data-act="demo-on">See it in 10 seconds: try an example attendee</button><p class="fine center">No AI needed. Your own data is set aside and comes back when you leave the example.</p></div>` : ''}
  ${prof ? `<a class="card-link" href="#/me" aria-label="Open my card">${cardHtml(prof, { mine: true, compact: true })}</a>` : ''}

  <section class="card comfort-card">
    <h2>Make it work for me</h2>
    <p class="fine">Tell Kkuk what you need. Every prompt your AI gets adapts: gentler days, low-pressure openers, simple English. Stays on this phone.</p>
    ${comfortChips()}
  </section>

  <section class="kicks" aria-label="What Kkuk does">
    <a class="kick" href="${prof ? '#/me' : '#/ai'}">
      <span class="kick-n num">1</span>
      <h2>Your AI introduces you</h2>
      <p>The AI that knows you writes your attendee card, in your voice. A badge test checks it before anyone sees it.</p>
      <span class="kick-go">${prof ? 'Open my card' : 'Let my AI introduce me'} →</span>
    </a>
    <a class="kick" href="${ids.length ? '#/plan' : '#/ai'}">
      <span class="kick-n num">2</span>
      <h2>Your AI plans your week</h2>
      <p>Up to <b class="num">${maxParallel}</b> sessions run at once. Your AI picks one per slot, with a reason, and one wildcard outside your bubble.</p>
      <span class="kick-go">${ids.length ? `My plan (${ids.length})` : 'Plan my week'} →</span>
    </a>
    <a class="kick hot" href="#/people">
      <span class="kick-n num">3</span>
      <h2>AI Hi! <small class="kick-sub">Your AIs say hi first</small></h2>
      <p>Swap cards by QR. Your AI reads theirs, written by their AI, and tells you where you connect and how to say hi.</p>
      <span class="kick-go">${nPeople ? `My people (${nPeople})` : 'How it works'} →</span>
    </a>
    <a class="kick shield" href="#/privacy">
      <span class="kick-n" aria-hidden="true">🔒</span>
      <h2>Keep your own data</h2>
      <p>No account, no server. Every prompt shows a receipt. ${ledgerSummary()}</p>
      <span class="kick-go">What left this phone →</span>
    </a>
  </section>
  <a class="card why-link" href="#/why"><b>Why it works</b><span>Each feature follows a finding from psychology and HCI research, from the liking gap to the replicant effect. See the evidence →</span></a>

  ${
    ids.length
      ? `<section class="card">
      <h2 class="h-small">${now < next.s ? 'Your first session' : 'Next up'}</h2>
      <ul class="slist">${sessionRow(next, { why: app.state.picks[next.id]?.why, showTime: true })}</ul>
      <p class="stats num"><b>${ids.length}</b> planned · <b>${stamped}</b> stamped with 꾹</p>
    </section>`
      : ''
  }
  <p class="fine center stamp-note">And when you make it to a session, press <b>꾹</b> (kkuk): a stamp, like in a passport. ${plural(app.programme.sessions.length, 'session')} · ${d.length} days · ${esc(c.location)}</p>
  ${footer()}`;
}

// ---------- the 10-second example (for curious people and busy judges) ----------
const BACKUP = (ed) => `kkuk-chi:v1:${ed}:before-example`;
function startDemo() {
  try {
    localStorage.setItem(BACKUP(app.edition), JSON.stringify(app.state));
  } catch {
    /* no storage: the example just lives in memory */
  }
  const profile = {
    name: 'Mina (example)',
    tagline: 'First CHI. Psychology meets data: how people decide what to buy',
    tags: ['consumer psychology', 'dark patterns', 'LLM agents', 'persuasion'],
    ask: 'Can LLM agents stand in for real shoppers?',
    seek: 'people designing persuasion that respects users',
    langs: ['English', '한국어'],
    interests: 'Consumer decision making, persuasive technology, dark patterns and deceptive design in shopping, trust, LLM agents that simulate users, behavioural economics.',
  };
  const idx = ensureIndex();
  const overall = score(idx, profile.interests + ' ' + profile.tags.join(' '));
  // Talk sessions only (poster halls and receptions would swamp the example), three slots a day for three days.
  const byDay = new Map();
  for (const s of app.programme.sessions) {
    if (!s.c.length || !/paper|panel|journal|keynote/i.test(typeOf(s).n)) continue;
    const k = dayKey(s.s, tz());
    if (!byDay.has(k)) byDay.set(k, new Map());
    const slots = byDay.get(k);
    if (!slots.has(s.s)) slots.set(s.s, []);
    slots.get(s.s).push({ s, sc: overall.get(s.id) || 0 });
  }
  const picks = {};
  const why = (s) => {
    const tag = profile.tags.map((t) => [t, score(idx, t).get(s.id) || 0]).sort((a, b) => b[1] - a[1])[0];
    return `Example reason: one of the closest matches to #${tag[1] ? tag[0] : profile.tags[0]} that day.`;
  };
  [...byDay].sort().slice(0, 3).forEach(([, slots], day) => {
    const ranked = [...slots.values()].map((l) => l.sort((a, b) => b.sc - a.sc)).filter((l) => l[0].sc > 0).sort((a, b) => b[0].sc - a[0].sc);
    const best = ranked.slice(0, 3);
    for (const l of best) picks[l[0].s.id] = { at: Date.now(), why: why(l[0].s) };
    const taken = best.map((l) => l[0].s);
    const others = [...slots.values()].flat().filter((x) => !picks[x.s.id]);
    // Day 1: two good sessions at once, so the "which would you regret missing more?" question shows.
    if (day === 0) {
      const rival = others.filter((x) => x.sc > 0 && taken.some((t) => overlaps(t, x.s))).sort((a, b) => b.sc - a.sc)[0];
      if (rival) picks[rival.s.id] = { at: Date.now(), why: why(rival.s) };
    }
    // Day 2: one wildcard from outside the bubble (the least related papers session), in a free slot.
    if (day === 1) {
      const wild = others.filter((x) => x.s.c.length >= 3 && !taken.some((t) => overlaps(t, x.s))).sort((a, b) => a.sc - b.sc)[0];
      if (wild) picks[wild.s.id] = { at: Date.now(), wildcard: true, why: 'Example wildcard: far from your interests, on purpose. New ideas come from outside your bubble.' };
    }
  });
  const first = Object.keys(picks).map((id) => app.byId.get(Number(id))).sort((a, b) => a.s - b.s)[0]?.id;
  const pickIds = Object.keys(picks).map(Number);
  const alex = { name: 'Alex (example)', tagline: 'I design checkout flows that don’t trick people', tags: ['dark patterns', 'e-commerce', 'design ethics'], ask: 'my audit of 200 shopping apps', seek: 'psychologists who model how people choose', langs: ['English', '한국어', 'Deutsch'] };
  const sam = { name: 'Sam (example)', tagline: 'Accessible maps for blind travellers', tags: ['accessibility', 'navigation'], ask: 'audio wayfinding', seek: 'people testing with real users' };
  app.state = {
    demo: true,
    picks,
    stamps: first ? { [first]: Date.now() } : {},
    people: {
      [cardKey(alex)]: { profile: alex, ids: pickIds.slice(0, 2), allowAi: true, at: Date.now(), hi: { before: 2, after: 4 } },
      [cardKey(sam)]: { profile: sam, ids: [], allowAi: false, at: Date.now() - 1, hi: { before: 3 } },
    },
    ledger: [],
    prefs: { interests: '', pace: 'balanced', days: [], name: 'Mina', lang: '한국어', profile, comfort: ['smalltalk', 'english', 'first'], share: { plan: false, ai: true, exp: 'week' } },
    aiNote: 'Example advice: the poster sessions are the easiest place to meet people one to one.',
  };
  persist();
  refreshScores();
  toast('This is Mina’s example. Look around: card, plan, people.');
  render();
}
function endDemo() {
  let back = null;
  try {
    back = JSON.parse(localStorage.getItem(BACKUP(app.edition)) || 'null');
    localStorage.removeItem(BACKUP(app.edition));
  } catch {
    back = null;
  }
  store.forget(app.edition);
  if (back && !back.demo) store.save(app.edition, back);
  app.state = store.load(app.edition);
  persist();
  refreshScores();
  toast('Example cleared. Your own data is back.');
  location.hash = '#/';
  render();
}

function logLeft(what, to) {
  app.state.ledger = [{ at: Date.now(), what, to }, ...(app.state.ledger || [])].slice(0, 40);
  persist();
}

function countBySlot() {
  const m = new Map();
  for (const s of app.programme.sessions) if (s.c.length) m.set(s.s, (m.get(s.s) || 0) + 1);
  return m.size ? m : new Map([[0, 0]]);
}

function viewBrowse(q) {
  const ds = days();
  const day = ds.includes(q.d) ? q.d : ds.find((d) => app.programme.sessions.some((s) => s.c.length && dayKey(s.s, tz()) === d)) || ds[0];
  const typesHere = new Map();
  for (const s of app.programme.sessions) typesHere.set(s.t, typeOf(s).n);
  const hasInterests = !!interestText().trim();
  return `
  <header class="page-head">
    <h1>Browse</h1>
    <p class="sub">${hasInterests ? 'Sessions that match what you told Kkuk come first.' : 'Tip: <a href="#/ai">tell Kkuk what you care about</a> and matches float to the top.'}</p>
  </header>
  <nav class="daytabs" aria-label="Conference days">
    ${ds
      .map((d) => `<a href="#/browse?d=${d}" class="${d === day ? 'on' : ''}" ${d === day ? 'aria-current="page"' : ''}><span>${dayLabel(d).split(' ')[0]}</span><b class="num">${dayLabel(d).split(' ')[1]}</b></a>`)
      .join('')}
  </nav>
  <div class="filters">
    <label class="search"><span class="sr">Search sessions, talks, authors or rooms</span>
      <input id="q" type="search" placeholder="Search titles, authors, rooms…" value="${esc(q.q || '')}" autocomplete="off"></label>
    <label class="sel"><span class="sr">Session type</span>
      <select id="type"><option value="">All types</option>${[...typesHere]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, n]) => `<option value="${id}" ${String(q.t) === String(id) ? 'selected' : ''}>${esc(n)}</option>`)
        .join('')}</select></label>
  </div>
  <div id="list" data-day="${day}">${browseList(day, q.q || '', q.t || '')}</div>
  ${footer()}`;
}

function browseList(day, text, type) {
  // Typing searches the whole week; otherwise you see one day at a time.
  const text2 = text.trim();
  const sess = app.programme.sessions.filter(
    (s) => (text2 || dayKey(s.s, tz()) === day) && (!type || String(s.t) === String(type)) && matchesText(app.programme, s, text2),
  );
  if (!sess.length) return `<p class="empty">Nothing matches “${esc(text2)}”${text2 ? ' all week' : ` on ${dayLabel(day, true)}`}.</p>`;
  const head = text2 ? `<p class="fine" role="status">${plural(sess.length, 'session')} match “${esc(text2)}” across the week.</p>` : '';
  const groups = new Map();
  for (const s of sess) {
    if (!groups.has(s.s)) groups.set(s.s, []);
    groups.get(s.s).push(s);
  }
  const LIMIT = 5; // fewer, better options first: the rest is one tap away
  return head + [...groups]
    .map(([start, list]) => {
      list.sort((a, b) => Number(picked(b.id)) - Number(picked(a.id)) || (app.scores.get(b.id) || 0) - (app.scores.get(a.id) || 0) || a.n.localeCompare(b.n));
      const key = `${day}:${start}`;
      const open = !!text || app.browseOpen.has(key) || list.length <= LIMIT + 1;
      const shown = open ? list : list.slice(0, LIMIT);
      const matches = list.filter(isMatch).length;
      const mine = list.filter((s) => picked(s.id)).length;
      return `<section class="slot">
        <h2 class="slot-head"><span class="num">${text2 ? dayLabel(dayKey(start, tz())) + ' · ' : ''}${hm(start, tz())}–${hm(list[0].e, tz())}</span>
          <small>${plural(list.length, 'session')} at once${matches ? ` · <b class="m">${matches} match you</b>` : ''}${mine ? ` · <b class="p">${mine} in plan</b>` : ''}</small></h2>
        <ul class="slist">${shown.map((s) => sessionRow(s)).join('')}</ul>
        ${open ? '' : `<button type="button" class="more" data-act="more" data-key="${key}">Show ${list.length - LIMIT} more at ${hm(start, tz())}</button>`}
      </section>`;
    })
    .join('');
}

async function viewSession(id) {
  const s = app.byId.get(Number(id));
  if (!s) return `<p class="empty">That session isn’t in this programme. <a href="#/browse">Browse sessions</a></p>`;
  const t = typeOf(s);
  const pick = app.state.picks[s.id];
  const clash = pickedIds()
    .map((x) => app.byId.get(x))
    .filter((o) => o.id !== s.id && overlaps(o, s));
  const stampedAt = app.state.stamps[s.id];
  const abs = await loadAbstracts(app.programme);
  const talks = s.c
    .map((cid) => {
      const c = app.programme.contents[cid];
      if (!c) return '';
      return `<li class="talk">
        <h3>${esc(c.ti)}${c.aw === 'B' ? ' <span class="badge best">Best paper</span>' : c.aw === 'H' ? ' <span class="badge hm">Honorable mention</span>' : ''}</h3>
        <p class="authors">${esc(shortAuthors(c.a, 8))}${c.af ? ` · <i>${esc(c.af)}</i>` : ''}</p>
        ${abs[cid] ? `<details><summary>Abstract</summary><p>${esc(abs[cid])}</p></details>` : ''}
        ${c.doi ? `<a class="doi" href="${esc(c.doi)}" rel="noopener" target="_blank">Open in ACM DL ↗</a>` : ''}
      </li>`;
    })
    .join('');
  return `
  <p class="back"><a href="javascript:history.back()">← Back</a></p>
  <article class="session">
    <header class="session-head">
      <span class="type" style="--type:${esc(t.c || '#8a94c7')}">${esc(t.n)}</span>
      <h1>${esc(s.n)}</h1>
      <p class="when num">${dayLabel(dayKey(s.s, tz()), true)} · ${hm(s.s, tz())}–${hm(s.e, tz())}</p>
      <p class="where">${esc(roomOf(s))}</p>
      ${s.d ? `<p class="desc">${esc(s.d)}</p>` : ''}
      <div class="row">${kkukButton(s, 'big')}
        <button type="button" class="btn stamp-btn ${stampedAt ? 'on' : ''}" data-act="stamp" data-id="${s.id}" aria-pressed="${!!stampedAt}">
          ${stampedAt ? 'Stamped ✓' : 'I was here'}</button>
        <a class="btn ghost" href="#/ics/${s.id}" data-act="ics-one" data-id="${s.id}">Calendar</a>
      </div>
      ${stampedAt ? `<div class="stamp-big" aria-hidden="true">${stampSvg('꾹')}</div>` : ''}
      ${pick?.why ? `<p class="why-box"><b>${pick.wildcard ? 'Wildcard. ' : ''}Why your AI picked it:</b> ${esc(pick.why)}</p>` : ''}
      ${peopleAt(s.id).length ? `<p class="fine people-here"><b>From your people:</b> ${esc(peopleAt(s.id).join(', '))} plan to be here.</p>` : ''}
      ${clash.length ? `<p class="warn-box">Same time as ${clash.map((o) => `<a href="#/s/${o.id}">${esc(o.n)}</a>`).join(', ')} in your plan.</p>` : ''}
    </header>
    ${talks ? `<h2 class="h-small">${plural(s.c.length, 'talk')}</h2><ol class="talks">${talks}</ol>` : ''}
  </article>
  ${footer()}`;
}

function viewAi() {
  const p = app.state.prefs;
  const prof = p.profile;
  const ds = days().filter((d) => app.programme.sessions.some((s) => s.c.length && dayKey(s.s, tz()) === d));
  const chosen = p.days?.length ? p.days : ds;
  const r = app.aiReply;
  const aiLinks = (which) => aiButtons(which);
  return `
  <header class="page-head">
    <p class="eyebrow">Bring your own AI</p>
    <h1>Your AI already knows you.</h1>
    <p class="sub">Kkuk doesn’t run an AI of its own, so it can’t pretend to know you. The AI you talk to every day can. Let it introduce you, then let it plan your CHI. Kkuk just turns its words into your card and your plan.</p>
  </header>

  <section class="card step comfort-card">
    <h2><span class="n num">1</span> Make it work for me <small class="opt">optional</small></h2>
    <p class="fine">Every prompt below adapts to what you pick. Your AI does the adapting; this stays on your phone.</p>
    ${comfortChips()}
  </section>

  <section class="card step" id="step1">
    <h2><span class="n num">2</span> Let your AI introduce you</h2>
    <p class="fine">Copy this prompt into the AI that knows you best (one with memory or your past chats works best). It writes your attendee card: a tagline, interest tags, a conversation starter.</p>
    <div class="row"><button type="button" class="btn primary" data-act="copy-intro">Copy intro prompt</button>${aiLinks('intro')}</div>
    ${receipt(['The intro prompt: the conference, the card format, and privacy rules your AI must follow', p.comfort?.length ? 'Your “make it work for me” choices' : null].filter(Boolean), ['Nothing else about you: your AI fills that in from what it already knows'])}
    <details class="peek"><summary>See the intro prompt</summary><pre>${esc(profilePrompt(app.programme.conf))}</pre></details>
    <label for="intro-reply" class="lbl">Paste your AI’s answer</label>
    <textarea id="intro-reply" rows="4" placeholder="Paste the whole answer. Extra text around the JSON is fine."></textarea>
    <button type="button" class="btn primary wide" data-act="read-intro">Make my card</button>
    <div id="intro-out">${prof ? cardHtml(prof, { mine: true, compact: true }) + '<p class="fine center"><a href="#/me">Open, edit or share your card →</a></p>' : ''}</div>
    <details class="peek"><summary>Rather write it yourself?</summary>
      <label for="interests" class="sr">Your interests</label>
      <textarea id="interests" rows="4" placeholder="e.g. Psychology + data science. Consumer decision-making, persuasion and dark patterns, LLM agents that simulate users.">${esc(p.interests)}</textarea>
    </details>
  </section>

  <form class="card step" id="ai-form">
    <h2><span class="n num">3</span> Shape your week</h2>
    <fieldset class="chips"><legend>How full should your days be?</legend>
      ${Object.entries(PACES)
        .map(([k, v]) => `<label class="chip"><input type="radio" name="pace" value="${k}" ${p.pace === k ? 'checked' : ''}><span>${v.label} <small>${v.hint}</small></span></label>`)
        .join('')}
    </fieldset>
    <fieldset class="chips"><legend>Days you are there</legend>
      ${ds.map((d) => `<label class="chip"><input type="checkbox" name="day" value="${d}" ${chosen.includes(d) ? 'checked' : ''}><span>${dayLabel(d)}</span></label>`).join('')}
    </fieldset>
    <button class="btn primary wide" type="submit">Make my schedule prompt</button>
  </form>

  <section class="card step" id="step2" ${app.lastPrompt ? '' : 'hidden'}>
    <h2><span class="n num">4</span> Ask your AI for a plan</h2>
    <p id="shortlist-info" class="fine">${app.lastPromptInfo || ''}</p>
    ${receipt(
      [prof ? 'Your card’s tagline, tags and “I’d love to meet”' : null, p.interests.trim() ? 'What you typed about your interests' : null, 'Your pace and days', p.comfort?.length || (p.lang && p.lang !== 'English') ? 'Your “make it work for me” choices and language' : null, 'About 90 session titles from the public programme'].filter(Boolean),
      ['Not your name, your plan, your stamps or the people you met'],
    )}
    <div class="row"><button type="button" class="btn primary" data-act="copy-prompt">Copy schedule prompt</button>${aiLinks('schedule')}</div>
    <details class="peek"><summary>See exactly what you are copying</summary><pre id="prompt-text">${esc(app.lastPrompt || '')}</pre></details>
  </section>

  <section class="card step" id="step3" ${app.lastPrompt || r ? '' : 'hidden'}>
    <h2><span class="n num">5</span> Paste the plan</h2>
    <label for="reply" class="sr">Your AI's answer</label>
    <textarea id="reply" rows="4" placeholder="Paste your AI's whole answer here. Extra text around the JSON is fine.">${esc(app.lastReplyText || '')}</textarea>
    <button type="button" class="btn primary wide" data-act="read-reply">Read the plan</button>
    <div id="reply-out">${r ? replyPreview(r) : ''}</div>
  </section>
  ${footer()}`;
}

// ---------- the card: you, in your AI's words ----------
function cardHtml(prof, { mine = false, compact = false, name = '' } = {}) {
  const pr = cleanProfile(prof);
  return `<figure class="pcard ${compact ? 'compact' : ''}">
    <div class="pcard-ring" aria-hidden="true">${ringSvg(`${app.programme.conf.short.toUpperCase()} · KKUK · SAY HI · `)}</div>
    <div class="pcard-top">
      <div class="pcard-kkuki" aria-hidden="true">${kkukiSvg('happy', 'tie', compact ? 48 : 64)}</div>
      <div>
        <p class="pcard-eyebrow">${mine ? 'My card · written by my AI' : 'Attendee card'}</p>
        <h2 class="pcard-name">${esc(pr.name || name || (mine ? 'Me' : 'A fellow attendee'))}</h2>
      </div>
    </div>
    ${pr.tagline ? `<p class="pcard-tagline">“${esc(pr.tagline)}”</p>` : ''}
    ${pr.tags.length ? `<ul class="pcard-tags">${pr.tags.map((t) => `<li>#${esc(t)}</li>`).join('')}</ul>` : ''}
    ${pr.ask ? `<p class="pcard-line"><b>Ask me about</b> ${esc(pr.ask)}</p>` : ''}
    ${pr.seek ? `<p class="pcard-line"><b>I’d love to meet</b> ${esc(pr.seek)}</p>` : ''}
    ${pr.langs.length ? `<p class="pcard-line"><b>Happy to chat in</b> ${pr.langs.map(esc).join(' · ')}</p>` : ''}
  </figure>`;
}

function shareOpts() {
  return { plan: false, ai: true, exp: 'week', ...(app.state.prefs.share || {}) };
}

/** My card link, built from my own sharing choices (plan off by default: where you are is personal). */
function myCardUrl(override = {}) {
  const prof = app.state.prefs.profile || { name: app.state.prefs.name };
  const o = { ...shareOpts(), ...override };
  const base = `${location.origin}${location.pathname}`;
  return `${base}#/c/${encodeCard(app.programme.edition, prof, o.plan ? pickedIds() : [], { allowAi: o.ai, expires: expiryDay(app.programme.conf, o.exp) })}`;
}

// A receipt: exactly what leaves this device, and what does not.
function receipt(inItems, outItems, note = '') {
  return `<div class="receipt" role="note" aria-label="What leaves this device">
    <p class="receipt-h">Receipt · what leaves this device</p>
    <ul>${inItems.map((x) => `<li class="in">${x}</li>`).join('')}${outItems.map((x) => `<li class="out">${x}</li>`).join('')}</ul>
    ${note ? `<p class="receipt-note">${note}</p>` : ''}
  </div>`;
}

function shareReceipt(o) {
  const pr = app.state.prefs.profile || {};
  return receipt(
    ['Your card: ' + ['name', 'tagline', 'tags', 'ask me about', 'I’d love to meet'].filter((f, i) => [pr.name, pr.tagline, pr.tags?.length, pr.ask, pr.seek][i]).join(', '), o.plan ? `Your plan: ${plural(pickedIds().length, 'session')} (when and where you’ll be)` : null, `Your choices: AI intros ${o.ai ? 'allowed' : 'not allowed'}, ${o.exp === 'never' ? 'no expiry' : 'expires ' + EXPIRY[o.exp].label}`].filter(Boolean),
    [o.plan ? null : 'Not your plan', 'Not your interests text, stamps or the people you met'].filter(Boolean),
    'The link itself is the card: there is no server copy to delete. Expiry is respected by Kkuk, but anyone can still read an old link.',
  );
}

function badgeBox(prof) {
  const found = badgeTest(prof);
  if (!found.length) return `<p class="guard ok" role="status"><b>Badge test passed.</b> No contact details, confidential work or personal sensitive details found.</p>`;
  return `<div class="guard warn" role="status"><p><b>Badge test: ${plural(found.length, 'thing')} to look at</b> before anyone scans your card.</p>
    <ul>${found.map((f) => `<li class="${f.level}">${esc(adviceFor(f))}</li>`).join('')}</ul>
    <p class="fine">Checked on your phone. Kkuk never blocks you: it’s your card. <a href="#/me">Edit my card</a></p></div>`;
}

function viewMe() {
  const prof = app.state.prefs.profile;
  if (!prof)
    return `<header class="page-head"><h1>My card</h1></header>
    <section class="card empty-plan">${kkukiSvg('basic', 'tie', 80)}
      <p>Your card is written by your own AI: how you want other attendees to see you.</p>
      <div class="row"><a class="btn primary" href="#/ai">Let my AI introduce me</a></div></section>${footer()}`;
  const o = shareOpts();
  const url = myCardUrl();
  let qr = '';
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, 'L');
    q.addData(url);
    q.make();
    qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'QR code for my Kkuk card' });
  } catch {
    qr = '';
  }
  const pr = cleanProfile(prof);
  return `
  <header class="page-head"><h1>My card</h1>
    <p class="sub">Show it, swap it, put it on your badge. You choose what it carries.</p></header>
  ${cardHtml(pr, { mine: true })}
  ${badgeBox(pr)}
  <form class="card share-opts" id="share-opts">
    <h2 class="h-small">What my card shares</h2>
    <label class="toggle"><input type="checkbox" name="plan" ${o.plan ? 'checked' : ''}><span><b>Include my plan</b><small>Anyone who scans it sees when and where you’ll be. Off by default.</small></span></label>
    <label class="toggle"><input type="checkbox" name="ai" ${o.ai ? 'checked' : ''}><span><b>OK to ask their AI about me</b><small>Lets people use “AI Hi” with your card. Their AI is told not to look you up or remember you.</small></span></label>
    <label class="sel">Card expires <select name="exp">${Object.entries(EXPIRY)
      .map(([k, v]) => `<option value="${k}" ${o.exp === k ? 'selected' : ''}>${v.label}</option>`)
      .join('')}</select></label>
    ${shareReceipt(o)}
  </form>
  ${qr ? `<div class="qr card"><div class="qr-img">${qr}</div><p class="fine">Let someone scan this to get your card${o.plan ? ' and plan' : ''}. They can keep it in their People.</p></div>` : ''}
  <div class="row actions"><button type="button" class="btn primary" data-act="share-card">Share my card</button><a class="btn" href="#/people">My people</a></div>
  <details class="card peek" id="edit-card" ${badgeTest(pr).length ? 'open' : ''}><summary>Edit my card</summary>
    <form id="card-form" class="edit-card">
      <label>Name<input name="name" maxlength="30" value="${esc(pr.name)}"></label>
      <label>Tagline<input name="tagline" maxlength="90" value="${esc(pr.tagline)}"></label>
      <label>Tags (comma separated)<input name="tags" value="${esc(pr.tags.join(', '))}"></label>
      <label>Ask me about<input name="ask" maxlength="90" value="${esc(pr.ask)}"></label>
      <label>I’d love to meet<input name="seek" maxlength="90" value="${esc(pr.seek)}"></label>
      <label>Happy to chat in (comma separated)<input name="langs" value="${esc(pr.langs.join(', '))}"></label>
      <button class="btn primary" type="submit">Save card</button>
    </form>
  </details>
  ${footer()}`;
}

const expired = (card) => card.expires && Date.now() > card.expires * 86400000;

function viewCard(payload) {
  const card = decodeCard(payload);
  if (!card) return `<p class="empty">This card link looks broken. Ask for it again.</p>${footer()}`;
  if (expired(card))
    return `<section class="card empty-plan">${kkukiSvg('sleepy', 'none', 70)}<h1>This card has expired</h1><p>Its owner chose to share it only until ${new Date(card.expires * 86400000).toLocaleDateString()}. Kkuk respects that.</p></section>${footer()}`;
  const ids = card.ids.filter((id) => app.byId.has(id));
  const list = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s);
  const mine = app.state.prefs.profile || { tags: [] };
  const common = inCommon(mine, card.profile, pickedIds(), ids);
  const key = cardKey(card.profile);
  const kept = !!app.state.people[key];
  const newOnes = list.filter((s) => !picked(s.id));
  app.pendingCard = card;
  return `
  <header class="page-head"><p class="eyebrow">Shared with Kkuk</p></header>
  ${cardHtml(card.profile)}
  ${
    common.tags.length || common.sessions.length || common.langs?.length
      ? `<p class="why-box"><b>You two:</b> ${[
          common.tags.length ? `both into ${common.tags.map((t) => '#' + esc(t)).join(' ')}` : '',
          common.sessions.length ? `both going to ${plural(common.sessions.length, 'session')}` : '',
          common.langs?.length ? `you both speak ${common.langs.map(esc).join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · ')}</p>`
      : ''
  }
  ${card.allowAi ? meetBlock('pending') : `<p class="guard info">${esc(card.profile.name || 'They')} prefer${card.profile.name ? 's' : ''} not to be looked up with AI. Say hi in person!</p>`}
  <div class="row actions">
    <button type="button" class="btn ${kept ? '' : 'primary'}" data-act="keep-card" ${kept ? 'disabled' : ''}>${kept ? 'In your people ✓' : 'Kkuk this card'}</button>
    ${newOnes.length ? `<button type="button" class="btn" data-act="take-all" data-ids="${newOnes.map((s) => s.id).join(',')}">Add their ${plural(newOnes.length, 'session')} to my plan</button>` : ''}
  </div>
  <p class="fine">Kept cards stay only on this phone${card.expires ? ` and fade on ${new Date(card.expires * 86400000).toLocaleDateString()}, as their owner chose` : ''}.</p>
  ${list.length ? `<h2 class="h-small">Their plan</h2><ul class="slist">${list.map((s) => sessionRow(s, { showTime: true })).join('')}</ul>` : ''}
  ${footer()}`;
}

// Hi check: guess before you say hi, say how it went after. People usually guess too low
// (Epley & Schroeder 2014; Boothby et al. 2018). Seeing your own numbers is the gentlest proof.
function hiCheck(key, x) {
  const h = x.hi || {};
  const who = esc(x.profile.name || 'them');
  const scale = (stage) =>
    `<div class="hi-scale" role="group" aria-label="${stage === 'before' ? 'My guess' : 'How it went'}, from 1 to 5">${HI_SCALE.map((l, i) => `<button type="button" class="hi-n num" data-act="hi" data-key="${key}" data-stage="${stage}" data-v="${i + 1}" aria-label="${i + 1} of 5: ${l}">${i + 1}</button>`).join('')}</div><p class="hi-ends" aria-hidden="true"><span>Awkward</span><span>Great</span></p>`;
  let body;
  if (h.before && h.after) {
    const d = h.after - h.before;
    body = `<p><b class="num">You guessed ${h.before}. It went ${h.after}.</b> ${d > 0 ? 'Better than you expected. That is the usual pattern: before talking to someone new, people guess too low.' : d === 0 ? 'Just as you expected.' : 'Harder than you expected. It happens, and it says little about the next one.'} <a href="#/why">Why?</a></p>
      <button type="button" class="link" data-act="hi-reset" data-key="${key}">Start over</button>`;
  } else if (h.before) {
    body = `<p>You guessed <b class="num">${h.before}</b> (${HI_SCALE[h.before - 1].toLowerCase()}). After you’ve talked to ${who}: how did it go?</p>${scale('after')}`;
  } else {
    body = `<p>Before you say hi to ${who}: how do you think it will go? Your guess stays on this phone.</p>${scale('before')}`;
  }
  return `<div class="hicheck"><h2 class="h-small">Hi check</h2>${body}</div>`;
}

function viewPeople() {
  const people = Object.entries(app.state.people).sort((a, b) => b[1].at - a[1].at);
  const hs = hiSummary(app.state.people);
  const me = app.state.prefs.profile;
  const myIds = pickedIds();
  return `
  <header class="page-head"><h1>People</h1>
    <p class="sub">Cards you kkuk’d from other attendees. No server, no directory: you swap cards in person or by link, like business cards.</p></header>
  ${me ? `<div class="row actions"><a class="btn primary" href="#/me">Show my card</a></div>` : `<div class="row actions"><a class="btn primary" href="#/ai">Make my card with my AI</a></div>`}
  ${hs ? `<p class="why-box"><b>Hi check so far:</b> you guessed <b class="num">${hs.guess}</b> out of 5 on average. It went <b class="num">${hs.went}</b>. ${hs.went > hs.guess ? '<a href="#/why">Why people guess too low →</a>' : '<a href="#/why">The research behind this →</a>'}</p>` : ''}
  ${
    people.length
      ? people
          .map(([key, x]) => {
            const c = inCommon(me || { tags: [] }, x.profile, myIds, x.ids);
            const same = c.sessions.map((id) => app.byId.get(id)).filter(Boolean).sort((a, b) => a.s - b.s);
            return `<section class="person">${cardHtml(x.profile, { compact: true })}
              ${c.tags.length ? `<p class="fine">Both into ${c.tags.map((t) => '#' + esc(t)).join(' ')}</p>` : ''}
              ${c.langs?.length ? `<p class="fine"><b>You both speak ${c.langs.map(esc).join(', ')}.</b></p>` : ''}
              ${same.length ? `<p class="fine"><b>Say hi at:</b> ${same.slice(0, 3).map((s) => `<a href="#/s/${s.id}">${esc(s.n)}</a> (${dayLabel(dayKey(s.s, tz()))} ${hm(s.s, tz())})`).join(', ')}</p>` : ''}
              ${x.allowAi === false ? `<p class="guard info">${esc(x.profile.name || 'They')} prefer${x.profile.name ? 's' : ''} not to be looked up with AI. Say hi in person!</p>` : `<details class="meet-d"><summary>Ask my AI about ${esc(x.profile.name || 'them')}</summary>${meetBlock(key)}</details>`}
              ${hiCheck(key, x)}
              <p class="row"><button type="button" class="link danger" data-act="drop-card" data-key="${key}">Remove card</button></p></section>`;
          })
          .join('')
      : `<section class="card empty-plan">${kkukiSvg('basic', 'none', 70)}<p>No cards yet. At CHI, scan someone’s Kkuk QR, or open a card link they send you.</p>
        <ol class="steps left"><li>You swap cards. Each was written by its owner’s own AI.</li><li>Kkuk shows what you share and where you’ll both be.</li><li>One tap: your AI, which knows you, reads their card and tells you how to say hi.</li></ol>
        ${app.state.demo ? '' : '<button type="button" class="btn primary" data-act="demo-on">Try it with an example</button>'}</section>`
  }
  ${footer()}`;
}

function meetFor(profile, ids) {
  const mineIds = new Set(pickedIds());
  const label = (s) => `${s.n} (${dayLabel(dayKey(s.s, tz()))} ${hm(s.s, tz())}, ${roomOf(s)})`;
  const theirs = ids.map((id) => app.byId.get(Number(id))).filter(Boolean).sort((a, b) => a.s - b.s);
  return meetPrompt(app.programme.conf, app.state.prefs.profile || {}, profile, {
    comfort: comfortRules(app.state.prefs.comfort, 'meet'),
    together: theirs.filter((s) => mineIds.has(s.id)).map(label),
    theirsOnly: theirs.filter((s) => !mineIds.has(s.id)).slice(0, 8).map(label),
  });
}

// One tap: open your AI with the prompt already typed in (where the AI supports it), and copy it too.
const AIS = {
  chatgpt: { label: 'ChatGPT', base: 'https://chatgpt.com/', q: (t) => `https://chatgpt.com/?q=${encodeURIComponent(t)}` },
  claude: { label: 'Claude', base: 'https://claude.ai/new', q: (t) => `https://claude.ai/new?q=${encodeURIComponent(t)}` },
  gemini: { label: 'Gemini', base: 'https://gemini.google.com/app', q: null },
};
function aiButtons(which) {
  return Object.entries(AIS)
    .map(([k, v]) => `<button type="button" class="btn" data-act="open-ai" data-ai="${k}" data-which="${esc(which)}" aria-label="Open ${v.label} with this prompt">${v.label} ↗</button>`)
    .join('');
}
function promptFor(which) {
  if (which === 'intro') return profilePrompt(app.programme.conf, comfortRules(app.state.prefs.comfort, 'card'));
  if (which === 'schedule') return app.lastPrompt || '';
  if (which === 'recap') return recapText();
  if (which.startsWith('meet:')) {
    const k = which.slice(5);
    const who = k === 'pending' ? app.pendingCard : app.state.people[k];
    return who && who.allowAi !== false ? meetFor(who.profile, who.ids) : '';
  }
  return '';
}
function recapText() {
  const stamped = pickedIds()
    .filter((x) => app.state.stamps[x])
    .map((x) => app.byId.get(x))
    .sort((a, b) => a.s - b.s)
    .map((s) => `${s.n}: ${s.c.slice(0, 3).map((c) => app.programme.contents[c]?.ti).filter(Boolean).join('; ')}`);
  return recapPrompt(app.programme.conf, app.state.prefs.profile, stamped, comfortRules(app.state.prefs.comfort, 'recap'));
}

function meetBlock(key) {
  return `<section class="card meet">
    <h2 class="meet-h">AI Hi! <small class="kick-sub">Your AIs say hi first</small></h2>
    <p class="fine">Their AI wrote this card. Yours knows you. Copy this into your AI and it tells you where you two connect and how to open the conversation.</p>
    ${receipt(['Their card, which they chose to share and to allow AI intros for', 'Sessions you will both attend, if they shared their plan', 'Your card'], ['No online lookup: your AI is told not to search for them', 'No memory: your AI is told not to save them'])}
    <div class="row"><button type="button" class="btn primary" data-act="meet" data-key="${key}">Copy AI Hi prompt</button>${aiButtons('meet:' + key)}</div>
  </section>`;
}

function peopleAt(id) {
  return Object.values(app.state.people)
    .filter((x) => x.ids.includes(Number(id)))
    .map((x) => x.profile.name || 'someone');
}

function replyPreview(r) {
  if (!r.picks.length)
    return `<p class="warn-box">I couldn’t find any session ids from this programme in that answer. Make sure you pasted the whole reply. If your AI invented ids, ask it: “Only use ids from the list.”</p>`;
  const sess = r.picks.map((p) => ({ p, s: app.byId.get(p.id) })).sort((a, b) => a.s.s - b.s.s);
  const clashes = new Set();
  for (let i = 0; i < sess.length; i++)
    for (let j = i + 1; j < sess.length; j++) if (overlaps(sess[i].s, sess[j].s)) (clashes.add(sess[i].s.id), clashes.add(sess[j].s.id));
  return `
    ${r.note ? `<p class="why-box"><b>Your AI says:</b> ${esc(r.note)}</p>` : ''}
    <p class="fine">${plural(sess.length, 'session')} found${r.unknown.length ? `, ${r.unknown.length} unknown id(s) ignored` : ''}${clashes.size ? `. ${clashes.size} overlap: you can choose later in My plan` : ''}.</p>
    <ul class="slist">${sess.map(({ p, s }) => sessionRow(s, { why: p.why, wildcard: p.wildcard, showTime: true, showKkuk: false })).join('')}</ul>
    <button type="button" class="btn primary wide" data-act="accept-reply">Kkuk all ${sess.length} into my plan</button>`;
}

// Bubble meter: how far the plan reaches beyond what you already care about. Worked out on the phone.
function bubbleBox() {
  const b = bubble(pickedIds().map((id) => ({ id, wildcard: app.state.picks[id]?.wildcard })), app.scores, topScoreCut());
  if (!b) return '';
  const seg = (k) => (b[k] ? `<span class="b-${k}" style="flex:${b[k]}"></span>` : '');
  return `<section class="card bubble"><h2 class="h-small">Bubble meter</h2>
    <div class="bubble-bar" aria-hidden="true">${seg('close')}${seg('stretch')}${seg('outside')}</div>
    <p class="bubble-key num"><span><i class="sw b-close" aria-hidden="true"></i><b>${b.close}</b> close to your interests</span> <span><i class="sw b-stretch" aria-hidden="true"></i><b>${b.stretch}</b> a stretch</span> <span><i class="sw b-outside" aria-hidden="true"></i><b>${b.outside}</b> outside your bubble</span></p>
    <p class="fine">${b.outside ? 'Good: new ideas tend to arrive from outside your usual circle.' : 'Everything here is near what you already know. Consider one wildcard: new ideas tend to arrive from outside your usual circle.'} Worked out on your phone from your card and interests. <a href="#/why">Why?</a></p></section>`;
}

function viewPlan() {
  const ids = pickedIds();
  if (!ids.length)
    return `<header class="page-head"><h1>My plan</h1></header>
    <section class="card empty-plan">${kkukiSvg('sleepy', 'none', 80)}
      <p>Nothing kkuk’d yet.</p>
      <div class="row"><a class="btn primary" href="#/ai">Ask my own AI</a><a class="btn" href="#/browse">Browse sessions</a></div></section>${footer()}`;
  const mine = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s || a.e - b.e);
  const byDay = new Map();
  for (const s of mine) {
    const k = dayKey(s.s, tz());
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(s);
  }
  const stamped = ids.filter((id) => app.state.stamps[id]).length;
  const daysHtml = [...byDay]
    .map(([d, list]) => {
      // cluster overlapping picks so a clash is shown as one decision
      const clusters = [];
      for (const s of list) {
        const last = clusters[clusters.length - 1];
        if (last && last.some((o) => overlaps(o, s))) last.push(s);
        else clusters.push([s]);
      }
      return `<section class="pday"><h2 class="day-head">${dayLabel(d, true)} <small class="num">${plural(list.length, 'session')}</small></h2>
      ${clusters
        .map((cl) =>
          cl.length === 1
            ? `<ul class="slist">${sessionRow(cl[0], { why: app.state.picks[cl[0].id]?.why, wildcard: app.state.picks[cl[0].id]?.wildcard, showTime: true })}</ul>`
            : `<div class="clash"><p class="clash-q"><b class="num">${hm(cl[0].s, tz())}</b> · ${cl.length} sessions at once. Which one would you regret missing more? Keep that one.</p>
              <ul class="slist">${cl.map((s) => sessionRow(s, { why: app.state.picks[s.id]?.why, wildcard: app.state.picks[s.id]?.wildcard, showTime: true })).join('')}</ul></div>`,
        )
        .join('')}</section>`;
    })
    .join('');
  return `
  <header class="page-head plan-head">
    <div><h1>My plan</h1><p class="sub num">${plural(ids.length, 'session')} · ${stamped} stamped</p></div>
    <div class="plan-stamps" aria-hidden="true">${stamped ? stampSvg(String(stamped)) : ''}</div>
  </header>
  ${app.state.aiNote ? `<p class="why-box"><b>Your AI’s advice:</b> ${esc(app.state.aiNote)}</p>` : ''}
  <div class="row actions">
    <button type="button" class="btn primary" data-act="share">Share my plan</button>
    <button type="button" class="btn" data-act="ics-all">Add all to calendar</button>
  </div>
  <div id="share-box" class="card" hidden>
    <label for="share-name">Your name on the shared plan (optional)</label>
    <input id="share-name" type="text" maxlength="30" value="${esc(app.state.prefs.profile?.name || app.state.prefs.name || '')}" placeholder="e.g. Jin from SKKU">
    <p class="fine">The link carries your card${app.state.prefs.profile ? '' : ' (just the name, if you add one)'} and the session numbers. Anyone with it sees your plan, can copy sessions into theirs and keep your card. ${app.state.prefs.profile ? '' : '<a href="#/ai">Let your AI write your card</a> to make it yours.'}</p>
    <div class="row"><button type="button" class="btn primary" data-act="share-go">Copy link</button></div>
  </div>
  ${bubbleBox()}
  ${daysHtml}
  ${
    stamped
      ? `<section class="card recap"><h2>Your CHI, told by your AI</h2><p class="fine">You stamped ${plural(stamped, 'session')}. Send them to the AI that knows you: it writes your recap and the threads worth following up.</p><div class="row"><button type="button" class="btn primary" data-act="recap">Copy recap prompt</button>${aiButtons('recap')}</div></section>`
      : ''
  }
  <p class="center"><button type="button" class="link danger" data-act="clear">Clear my plan</button></p>
  ${footer()}`;
}

function viewShared(edition, idsText, q) {
  const ids = decodeIds(idsText).filter((id) => app.byId.has(id));
  const name = (q.n || '').slice(0, 30);
  const list = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s);
  const newOnes = list.filter((s) => !picked(s.id));
  return `
  <header class="page-head">
    <p class="eyebrow">Shared with Kkuk</p>
    <h1>${name ? `${esc(name)}’s plan` : 'A shared plan'}</h1>
    <p class="sub">${plural(list.length, 'session')} at ${esc(app.programme.conf.short)}. Kkuk the ones you like, or take them all.</p>
  </header>
  ${list.length ? `<div class="row actions"><button type="button" class="btn primary" data-act="take-all" data-ids="${newOnes.map((s) => s.id).join(',')}" ${newOnes.length ? '' : 'disabled'}>${newOnes.length ? `Add ${newOnes.length} to my plan` : 'All already in your plan'}</button></div>` : '<p class="empty">This link has no sessions from this programme.</p>'}
  <ul class="slist">${list.map((s) => sessionRow(s, { showTime: true })).join('')}</ul>
  ${footer()}`;
}

function viewAbout() {
  const c = app.programme.conf;
  const live = app.live;
  return `
  <header class="page-head"><h1>About Kkuk for CHI</h1></header>
  <section class="card prose">
    <p><b>Kkuk</b> (꾹, the sound of pressing a stamp firmly) started as a Korean web service that turns a trip plan made with your own AI into a phone-friendly page. This is its conference edition.</p>
    <p>Big conferences overload choice: at CHI, dozens of sessions run in parallel. Kkuk keeps the choosing with you and the AI you already trust, then gets out of the way: one session per slot, a reason for each pick, a stamp when you go.</p>
    <h2 class="h-small">Research</h2>
    <p>Each design choice follows a finding from social psychology, HCI or data science: <a href="#/why">why it works</a>.</p>
    <h2 class="h-small">Privacy</h2>
    <p><b>Bring your own AI, keep your own data.</b> Kkuk’s guardrails:</p>
    <ul>
      <li><b>Badge test.</b> Your AI knows more about you than belongs on a badge. Kkuk checks your card on your phone for contact details, confidential work and personal sensitive details, and asks before you share. It never blocks you.</li>
      <li><b>Receipts.</b> Every prompt and link shows exactly what leaves your device, and what doesn’t.</li>
      <li><b>Consent travels with the card.</b> Your plan is off by default (where you’ll be is personal). You choose whether people may ask their AI about you, and when your card expires. Kept cards fade when their owners said so.</li>
      <li><b>Third parties are protected in prompts.</b> When you ask your AI about someone, it is told not to look them up online or save them to memory.</li>
    </ul>
    <ul>
      <li>No account, no cookies, no analytics, no ads.</li>
      <li>Kkuk never calls an AI. Your interests are only sent anywhere if you paste the prompt into your own AI.</li>
      <li>Your plan and stamps live in this browser’s storage. Shared links carry only session numbers and an optional name.</li>
      <li>The only network requests are for the app itself and the public CHI programme feed.</li>
    </ul>
    <h2 class="h-small" id="left">What left this phone</h2>
    <p class="fine">Every prompt you copied and every link you shared, recorded only here so you can see it. Nothing else has left.</p>
    ${
      (app.state.ledger || []).length
        ? `<ol class="ledger">${app.state.ledger
            .map((x) => `<li><span class="num">${new Date(x.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span> ${esc(x.what)} <b>→ ${esc(x.to)}</b></li>`)
            .join('')}</ol><p><button type="button" class="link" data-act="clear-ledger">Clear this list</button></p>`
        : '<p class="guard ok">Nothing yet. Kkuk has sent nothing anywhere.</p>'
    }
    <p><button type="button" class="btn" data-act="forget">Forget everything on this device</button></p>
    <h2 class="h-small">Programme data</h2>
    <p>Programme data © ACM ${esc(c.short)}, licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener">CC BY-NC-SA 4.0</a>, from the <a href="https://chidigitalexperience.org/programme-data/" rel="noopener">CHI Digital Experience feed</a>. Kkuk for CHI is non-commercial.</p>
    <p class="num fine">Edition <b>${esc(app.programme.edition)}</b> · revision ${app.programme.revision}${
      live ? ` · live feed checked ${new Date(live.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (rev ${live.revision})` : ''
    }</p>
    <p class="fine">During the conference Kkuk checks the official feed every minute and tells you if a session in your plan changes room or time.</p>
    <label class="sel">Programme <select id="edition">${Object.keys(EDITIONS)
      .filter((e) => e !== 'chi2027')
      .map((e) => `<option value="${e}" ${e === app.edition ? 'selected' : ''}>${e === 'sandbox' ? 'Sandbox (test data)' : e.toUpperCase().replace('CHI', 'CHI ')}</option>`)
      .join('')}</select></label>
    <h2 class="h-small">Open source</h2>
    <p>Code under the MIT licence: <a href="https://github.com/tbtt565/kkuk-chi" rel="noopener">github.com/tbtt565/kkuk-chi</a>.</p>
  </section>
  ${footer()}`;
}

// Why it works: every design choice traced to a finding. Honest about what is not yet tested.
function viewWhy() {
  const item = (h, body, cite) => `<section class="card prose why-card"><h2>${h}</h2>${body}<p class="cite">${cite}</p></section>`;
  return `
  <header class="page-head"><h1>Why it works</h1>
    <p class="sub">Kkuk is designed from research in social psychology, human-computer interaction and data science. Here is the finding behind each choice.</p></header>
  ${item(
    'AI Hi: your AIs say hi first',
    '<p>The hard part of meeting someone is the moment before. People expect a conversation with a stranger to go worse than it does, and afterwards they underestimate how much the other person liked them. The shyer the person, the wider that gap.</p><p>So Kkuk helps <b>before</b> the conversation: it lowers the uncertainty of a first meeting by showing what you share and where to find each other. Then it gets out of the way.</p>',
    'Epley &amp; Schroeder (2014), <i>J. Exp. Psychol. General</i>. Boothby, Cooney, Sandstrom &amp; Clark (2018), <i>Psychological Science</i>. Berger &amp; Calabrese (1975), <i>Human Communication Research</i>.',
  )}
  ${item(
    'Hi check: guess first, then see',
    '<p>Telling someone “it will go better than you think” rarely helps. Seeing your own numbers does. Before you say hi you guess how it will go; afterwards you say how it went. Over a few conversations you see your own gap.</p>',
    'Boothby et al. (2018). Epley &amp; Schroeder (2014).',
  )}
  ${item(
    'Every card is written by an AI, and says so',
    '<p>In a study of host profiles, people trusted AI-written profiles less only when they believed some profiles were AI-written and others were not. When all of them were, the distrust disappeared. In Kkuk every card is written by its owner’s AI and labelled that way, so nobody is the odd one out.</p>',
    'Jakesch, French, Ma, Hancock &amp; Naaman (2019), <i>CHI ’19</i>: the “replicant effect”.',
  )}
  ${item(
    'Openers are things to say, not a script',
    '<p>AI-suggested replies make conversations warmer and partners feel closer. But people who are suspected of letting AI talk for them are judged more harshly. So your AI prepares you, and you do the talking, in your own voice, face to face.</p>',
    'Hohenstein et al. (2023), <i>Scientific Reports</i>. Hancock, Naaman &amp; Levy (2020), <i>J. Computer-Mediated Communication</i>.',
  )}
  ${item(
    '“What you share” and “Ask me about”',
    '<p>People are drawn to those they see as similar, and people who ask questions are liked more. Kkuk shows shared interests, sessions and languages first, and every card carries a question to ask.</p>',
    'Montoya, Horton &amp; Kirchner (2008), <i>J. Social and Personal Relationships</i>. Huang, Yeomans, Brooks, Minson &amp; Gino (2017), <i>J. Personality and Social Psychology</i>.',
  )}
  ${item(
    'One session per slot, and the regret question',
    '<p>More options can make choosing harder and less satisfying. Kkuk’s ranking, done on your phone, cuts about 450 sessions to a shortlist, and your AI picks one per slot with a reason. When two picks clash, Kkuk asks which you would regret missing: anticipated regret is something people really do weigh when they decide, so Kkuk asks about it directly.</p>',
    'Iyengar &amp; Lepper (2000), <i>J. Personality and Social Psychology</i>. Zeelenberg (1999), <i>J. Behavioral Decision Making</i>.',
  )}
  ${item(
    'The wildcard and the bubble meter',
    '<p>Recommendations that only match what you already like narrow what you see. New information tends to reach us through weak ties and unfamiliar circles. So your AI adds one wildcard, and the bubble meter shows how much of your plan is close to your interests, a stretch, or outside your bubble.</p>',
    'Granovetter (1973), <i>American Journal of Sociology</i>. Kotkov, Wang &amp; Veijalainen (2016), <i>Knowledge-Based Systems</i>, on serendipity in recommender systems.',
  )}
  ${item(
    'The badge test and receipts',
    '<p>Privacy is not “public or secret”. It is whether information flows in a way that fits the context it came from. Your AI knows things you told it in private; a conference badge is a different context. The badge test checks that step, and receipts show every flow.</p>',
    'Nissenbaum (2004), <i>Washington Law Review</i>: contextual integrity.',
  )}
  <section class="card prose"><h2>What is not tested yet</h2>
    <p>These studies shaped the design. Kkuk itself has not been evaluated in a study, and a phone app is not a lab. The open question is the one Kkuk was built to ask: <b>when two people’s own AIs introduce them, does the first conversation get easier, and for whom?</b> The Hi check is a first, private step toward an answer. Your guesses never leave your phone.</p>
  </section>
  ${footer()}`;
}

// ---------- router ----------
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = h.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs));
  return { parts: path.split('/').filter(Boolean), q };
}

async function render() {
  const { parts, q } = parseHash();
  const tab = parts[0] || 'home';
  let html;
  if (tab === 'browse') html = viewBrowse(q);
  else if (tab === 's') html = await viewSession(parts[1]);
  else if (tab === 'ai') html = viewAi();
  else if (tab === 'plan') html = viewPlan();
  else if (tab === 'p') {
    if (parts[1] && parts[1] !== app.edition && EDITIONS[parts[1]]) return switchEdition(parts[1]);
    html = viewShared(parts[1], parts[2] || '', q);
  } else if (tab === 'c') {
    const card = decodeCard(parts[1]);
    if (card && card.edition && card.edition !== app.edition && EDITIONS[card.edition]) return switchEdition(card.edition);
    html = viewCard(parts[1]);
  } else if (tab === 'me') html = viewMe();
  else if (tab === 'people') html = viewPeople();
  else if (tab === 'about' || tab === 'privacy') html = viewAbout();
  else if (tab === 'why') html = viewWhy();
  else html = viewHome();
  if (app.state.demo)
    html = `<div class="demo-bar" role="note"><span>You’re looking at an example attendee.</span><button type="button" class="btn" data-act="demo-off">Leave example</button></div>` + html;
  main.innerHTML = html;
  if (tab === 'privacy') requestAnimationFrame(() => $('#left')?.scrollIntoView());
  for (const a of document.querySelectorAll('.tabbar a')) {
    const map = { s: '', p: 'people', c: 'people', me: 'people', about: 'home', privacy: 'home', why: 'home' };
    const on = a.dataset.tab === (tab in map ? map[tab] : tab);
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const titles = { browse: 'Browse', ai: 'Your AI', plan: 'My plan', about: 'About', s: 'Session', p: 'Shared plan', c: 'Card', me: 'My card', people: 'People', why: 'Why it works' };
  document.title = `${titles[tab] ? titles[tab] + ' · ' : ''}Kkuk for ${app.programme.conf.short}`;
  if (!render.keepScroll) window.scrollTo(0, 0);
  render.keepScroll = false;
  const h1 = main.querySelector('h1');
  if (h1 && render.focus) {
    h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: true });
  }
  render.focus = true;
}

async function switchEdition(ed) {
  const url = new URL(location.href);
  url.searchParams.set('edition', ed);
  location.replace(url.toString());
}

// ---------- actions ----------
function toggleKkuk(id, btn) {
  const s = app.byId.get(id);
  if (!s) return;
  if (picked(id)) delete app.state.picks[id];
  else app.state.picks[id] = { at: Date.now() };
  persist();
  const on = picked(id);
  for (const b of document.querySelectorAll(`.kkuk[data-id="${id}"]`)) {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${on ? 'Remove from my plan' : 'Add to my plan'}: ${s.n}`);
    b.querySelector('.kkuk-txt').textContent = on ? 'In plan' : 'Kkuk';
    b.closest('.srow')?.classList.toggle('is-picked', on);
    if (on) {
      b.classList.remove('pressed');
      void b.offsetWidth;
      b.classList.add('pressed');
    }
  }
  const clash = on && pickedIds().some((o) => o !== id && overlaps(app.byId.get(o), s));
  toast(on ? (clash ? 'Kkuk! Heads up: it overlaps another session in your plan.' : 'Kkuk! Added to your plan.') : 'Removed from your plan.');
  if (parseHash().parts[0] === 'plan') {
    render.keepScroll = true;
    render.focus = false;
    render();
  }
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
}

function makePrompt(form) {
  const interests = ($('#interests')?.value || '').slice(0, 4000);
  const pace = form.querySelector('input[name=pace]:checked')?.value || 'balanced';
  const ds = [...form.querySelectorAll('input[name=day]:checked')].map((i) => i.value);
  const comfort = app.state.prefs.comfort || [];
  app.state.prefs = { ...app.state.prefs, interests, pace, days: ds };
  persist();
  refreshScores();
  const cands = shortlist(app.programme, app.scores, { days: ds });
  app.lastPrompt = buildPrompt(app.programme, cands, { interests, profile: app.state.prefs.profile, pace, days: ds, comfort: comfortRules(comfort, 'plan') });
  app.lastPromptInfo = `Your phone shortlisted ${cands.length} of ${app.programme.sessions.length} sessions${app.index?.withAbstracts ? ' (reading titles and abstracts)' : ''}. The prompt is about ${Math.round(app.lastPrompt.length / 4 / 100) / 10}k tokens.`;
  $('#prompt-text').textContent = app.lastPrompt;
  $('#shortlist-info').textContent = app.lastPromptInfo;
  $('#step2').hidden = false;
  $('#step3').hidden = false;
  $('#step2').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = Number(el.dataset.id);
  if (act === 'demo-on') return startDemo();
  if (act === 'demo-off') return endDemo();
  if (act === 'clear-ledger') {
    app.state.ledger = [];
    persist();
    render.keepScroll = true;
    return render();
  }
  if (act === 'hi' || act === 'hi-reset') {
    const x = app.state.people[el.dataset.key];
    if (!x) return;
    if (act === 'hi-reset') delete x.hi;
    else x.hi = { ...(x.hi || {}), [el.dataset.stage]: Number(el.dataset.v) };
    persist();
    if (act === 'hi') toast(el.dataset.stage === 'before' ? 'Guess saved. Now go say hi.' : `You guessed ${x.hi.before}. It went ${x.hi.after}.`);
    render.keepScroll = true;
    render.focus = false;
    return render();
  }
  if (act === 'kkuk') {
    e.preventDefault();
    toggleKkuk(id, el);
  } else if (act === 'more') {
    app.browseOpen.add(el.dataset.key);
    const list = $('#list');
    const { q } = parseHash();
    list.innerHTML = browseList(list.dataset.day, $('#q').value, $('#type').value || q.t || '');
  } else if (act === 'stamp') {
    if (app.state.stamps[id]) delete app.state.stamps[id];
    else {
      app.state.stamps[id] = Date.now();
      if (!picked(id)) app.state.picks[id] = { at: Date.now() };
    }
    persist();
    toast(app.state.stamps[id] ? '꾹! Stamped. You were here.' : 'Stamp removed.');
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (act === 'ics-one') {
    e.preventDefault();
    download(`chi-session-${id}.ics`, buildIcs(app.programme, [id], { [id]: app.state.picks[id]?.why }), 'text/calendar');
  } else if (act === 'ics-all') {
    const notes = Object.fromEntries(pickedIds().map((x) => [x, app.state.picks[x]?.why]));
    download(`my-${app.programme.edition}-plan.ics`, buildIcs(app.programme, pickedIds(), notes), 'text/calendar');
    toast('Calendar file ready. Open it to add your sessions.');
  } else if (act === 'share') {
    const box = $('#share-box');
    box.hidden = !box.hidden;
    if (!box.hidden) $('#share-name').focus();
  } else if (act === 'share-go') {
    const name = $('#share-name').value.trim();
    app.state.prefs.name = name;
    persist();
    if (name && app.state.prefs.profile) app.state.prefs.profile.name = name;
    persist();
    const o = shareOpts();
    const url = app.state.prefs.profile
      ? myCardUrl({ plan: true })
      : `${location.origin}${location.pathname}#/c/${encodeCard(app.programme.edition, { name }, pickedIds(), { allowAi: o.ai, expires: expiryDay(app.programme.conf, o.exp) })}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'My CHI plan', text: `${name ? name + '’s' : 'My'} plan for ${app.programme.conf.short}`, url });
        return;
      } catch {
        /* cancelled: fall back to copy */
      }
    }
    logLeft('Your card and plan, as a link', 'Share');
    toast((await copy(url)) ? 'Link copied.' : url);
  } else if (act === 'share-card') {
    const url = myCardUrl();
    logLeft(`Your card${shareOpts().plan ? ' and plan' : ''}, as a link`, 'Share');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'My Kkuk card', text: `My card for ${app.programme.conf.short}`, url });
        return;
      } catch {
        /* cancelled */
      }
    }
    toast((await copy(url)) ? 'Card link copied.' : url);
  } else if (act === 'copy-intro') {
    logLeft('Intro prompt', 'Clipboard');
    toast((await copy(promptFor('intro'))) ? 'Intro prompt copied. Paste it into your AI.' : 'Open “See the intro prompt” and copy it.');
  } else if (act === 'read-intro') {
    const prof = parseProfile($('#intro-reply').value);
    if (!prof) {
      $('#intro-out').innerHTML = '<p class="warn-box">I couldn’t read a card in that answer. Paste the whole reply, including the part in { }.</p>';
      return;
    }
    if (!prof.name && app.state.prefs.name) prof.name = app.state.prefs.name;
    app.state.prefs.profile = prof;
    persist();
    refreshScores();
    $('#intro-out').innerHTML = cardHtml(prof, { mine: true, compact: true }) + badgeBox(prof) + '<p class="fine center">Saved on this phone. <a href="#/me">Edit or share your card →</a> Next: shape your week below.</p>';
    toast(badgeTest(prof).length ? 'Card ready. Have a look at the badge test.' : '꾹! Your card is ready.');
    $('#intro-out .guard').scrollIntoView({ block: 'nearest' });
  } else if (act === 'meet') {
    const k = el.dataset.key;
    const who = k === 'pending' ? app.pendingCard : app.state.people[k];
    if (!who || who.allowAi === false) return;
    logLeft(`Prompt about ${who.profile.name || 'a card you received'}`, 'Clipboard');
    toast((await copy(meetFor(who.profile, who.ids))) ? 'Copied. Paste it into your AI.' : 'Copy failed. Try again.');
  } else if (act === 'recap') {
    logLeft('Recap prompt', 'Clipboard');
    toast((await copy(recapText())) ? 'Recap prompt copied. Paste it into your AI.' : 'Copy failed.');
  } else if (act === 'open-ai') {
    const ai = AIS[el.dataset.ai];
    const text = promptFor(el.dataset.which);
    if (!ai || !text) return toast('Make the prompt first.');
    // Long prompts (the schedule) don't fit in a link: open the AI and paste.
    const url = ai.q && text.length < 6000 ? ai.q(text) : ai.base;
    window.open(url, '_blank', 'noopener'); // open first: browsers only allow it right after the tap
    const names = { intro: 'Intro prompt', schedule: 'Schedule prompt', recap: 'Recap prompt' };
    const w = el.dataset.which;
    const who = w.startsWith('meet:') ? (w === 'meet:pending' ? app.pendingCard : app.state.people[w.slice(5)]) : null;
    logLeft(names[w] || `Prompt about ${who?.profile.name || 'someone you met'}`, ai.label);
    const ok = await copy(text);
    toast(url === ai.base ? (ok ? `Copied. Paste it into ${ai.label}.` : `Open ${ai.label} and paste the prompt.`) : `Opening ${ai.label} with your prompt. It’s copied too.`);
  } else if (act === 'keep-card') {
    const card = app.pendingCard;
    if (!card) return;
    const hi = app.state.people[cardKey(card.profile)]?.hi;
    app.state.people[cardKey(card.profile)] = { profile: card.profile, ids: card.ids, allowAi: card.allowAi, expires: card.expires, at: Date.now(), ...(hi ? { hi } : {}) };
    persist();
    toast(`Kkuk! ${card.profile.name || 'Their card'} is in your people.`);
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (act === 'drop-card') {
    delete app.state.people[el.dataset.key];
    persist();
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (act === 'take-all') {
    const ids = el.dataset.ids.split(',').map(Number).filter(Boolean);
    for (const x of ids) if (!picked(x)) app.state.picks[x] = { at: Date.now(), why: 'From a shared plan' };
    persist();
    toast(`Kkuk! ${plural(ids.length, 'session')} added.`);
    render.keepScroll = true;
    render();
  } else if (act === 'copy-prompt') {
    logLeft('Schedule prompt', 'Clipboard');
    toast((await copy(app.lastPrompt || '')) ? 'Prompt copied. Paste it into your AI.' : 'Select the text below and copy it.');
  } else if (act === 'read-reply') {
    app.lastReplyText = $('#reply').value;
    app.aiReply = parseReply(app.lastReplyText, app.programme);
    $('#reply-out').innerHTML = replyPreview(app.aiReply);
    $('#reply-out').querySelector('.btn, .warn-box')?.scrollIntoView({ block: 'nearest' });
  } else if (act === 'accept-reply') {
    const r = app.aiReply;
    for (const p of r.picks) app.state.picks[p.id] = { at: Date.now(), why: p.why, wildcard: p.wildcard };
    if (r.note) app.state.aiNote = r.note;
    persist();
    app.aiReply = null;
    app.lastReplyText = '';
    toast(`Kkuk! ${plural(r.picks.length, 'session')} in your plan.`);
    location.hash = '#/plan';
  } else if (act === 'clear') {
    if (confirm('Remove every session and stamp from your plan on this device?')) {
      app.state.picks = {};
      app.state.stamps = {};
      app.state.aiNote = '';
      persist();
      render();
    }
  } else if (act === 'forget') {
    if (confirm('Delete your plan, stamps and interests from this device?')) {
      store.forget(app.edition);
      app.state = store.load(app.edition);
      refreshScores();
      persist();
      toast('Done. Nothing of yours is left on this device.');
      render();
    }
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'ai-form') {
    e.preventDefault();
    makePrompt(e.target);
  } else if (e.target.id === 'card-form') {
    e.preventDefault();
    const f = new FormData(e.target);
    const old = app.state.prefs.profile || {};
    app.state.prefs.profile = cleanProfile({ ...old, name: f.get('name'), tagline: f.get('tagline'), tags: String(f.get('tags')).split(','), ask: f.get('ask'), seek: f.get('seek'), langs: String(f.get('langs') || '').split(',') });
    app.state.prefs.name = app.state.prefs.profile.name;
    persist();
    refreshScores();
    toast('Card saved.');
    render.keepScroll = true;
    render();
  }
});

let searchTimer;
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const list = $('#list');
      list.innerHTML = browseList(list.dataset.day, e.target.value, $('#type').value);
    }, 150);
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'type') {
    const list = $('#list');
    list.innerHTML = browseList(list.dataset.day, $('#q').value, e.target.value);
  } else if (e.target.name === 'lang') {
    app.state.prefs.lang = e.target.value;
    persist();
    toast(e.target.value === 'English' ? 'Prompts in English.' : `Your AI will answer in ${e.target.value}.`);
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (e.target.name === 'comfort') {
    const on = new Set(app.state.prefs.comfort || []);
    if (e.target.checked) on.add(e.target.value);
    else on.delete(e.target.value);
    app.state.prefs.comfort = Object.keys(COMFORT).filter((k) => on.has(k));
    persist();
    for (const i of document.querySelectorAll(`input[name=comfort][value="${e.target.value}"]`)) i.checked = e.target.checked;
    toast(e.target.checked ? `Got it: “${COMFORT[e.target.value].label}”. Your prompts will adapt.` : 'Removed.');
  } else if (e.target.closest('#share-opts')) {
    const f = new FormData($('#share-opts'));
    app.state.prefs.share = { plan: f.get('plan') === 'on', ai: f.get('ai') === 'on', exp: f.get('exp') || 'week' };
    persist();
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (e.target.id === 'edition') {
    switchEdition(e.target.value);
  }
});

window.addEventListener('hashchange', () => render());

// ---------- start ----------
async function start() {
  const want = new URL(location.href).searchParams.get('edition');
  app.edition = EDITIONS[want] ? want : DEFAULT_EDITION;
  try {
    app.state = store.load(app.edition);
    // Cards fade when their owners said so.
    for (const [k, x] of Object.entries(app.state.people || {})) if (x.expires && Date.now() > x.expires * 86400000) delete app.state.people[k];
    setProgramme(await loadProgramme(app.edition));
  } catch (err) {
    main.innerHTML = `<section class="card"><h1>Can’t load the programme</h1><p>${esc(err.message)}</p><p>Check your connection and reload.</p></section>`;
    return;
  }
  updateBadge();
  render.focus = false;
  await render();
  document.documentElement.classList.add('ready');
  // quietly improve matching once the abstracts arrive
  (window.requestIdleCallback || setTimeout)(() => upgradeIndexWithAbstracts().catch(() => {}));
  watchLive(
    app.edition,
    () => app.programme,
    (fresh) => {
      const changes = diffPicked(app.programme, fresh, pickedIds());
      setProgramme(fresh);
      if (changes.length) toast(`Programme updated: ${changes.map((c) => `${c.name} (${c.kind === 'room' ? 'new room: ' + c.room : c.kind === 'time' ? 'new time' : 'removed'})`).join('; ')}`);
      render.keepScroll = true;
      render.focus = false;
      render();
    },
    (info) => (app.live = info),
  );
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
start();
