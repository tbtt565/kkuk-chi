// Kkuk for CHI: the app. Plain ES modules, no build step, no framework, no tracking.
import { esc, dayKey, hm, dayLabel, dowShort, dayNum, overlaps, shortAuthors } from './util.js';
import { t, tn, setLang, initialLang, lang as uiLang, langName, codeFor, locale, UI_LANGS } from './i18n.js';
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
// Your AI answers in the language you picked (the prompt itself stays in English).
const arw = () => (document.documentElement.dir === 'rtl' ? '←' : '→');
const aiLang = () => app.state.prefs.lang || langName();
const comfortRules = (keys, kind) => baseRules(keys, kind, aiLang());
const nSess = (n) => tn(n, '{n} session', '{n} sessions');
const nTalks = (n) => tn(n, '{n} talk', '{n} talks');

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
  homeDay: null, // the day Home shows, if you picked one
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
const roomOf = (s) => app.programme.rooms[s.r] || t('Room to be announced');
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
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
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
  return `<button type="button" class="kkuk ${size} ${on ? 'on' : ''}" data-act="kkuk" data-id="${s.id}" aria-pressed="${on}" aria-label="${on ? t('Remove from my plan') : t('Add to my plan')}: ${esc(s.n)}">
    <span class="kkuk-dot" aria-hidden="true">꾹</span><span class="kkuk-txt">${on ? t('In plan') : t('Kkuk')}</span></button>`;
}

function badges(s) {
  const out = [];
  const aw = s.c.map((id) => app.programme.contents[id]?.aw).filter(Boolean);
  if (aw.includes('B')) out.push(`<span class="badge best">${t('Best paper')}</span>`);
  else if (aw.length) out.push(`<span class="badge hm">${t('Award')}</span>`);
  if (isMatch(s)) out.push(`<span class="badge match">${t('Matches you')}</span>`);
  if (app.state.stamps[s.id]) out.push(`<span class="badge stamped">${t('Stamped')}</span>`);
  return out.join('');
}

function sessionRow(s, { why = '', wildcard = false, showTime = false, showKkuk = true } = {}) {
  const ty = typeOf(s);
  return `<li class="srow ${picked(s.id) ? 'is-picked' : ''}">
    <a class="srow-main" href="#/s/${s.id}">
      <span class="type" style="--type:${esc(ty.c || '#8a94c7')}">${esc(ty.n)}</span>
      ${showTime ? `<span class="time num">${dayLabel(dayKey(s.s, tz()))} · ${hm(s.s, tz())}–${hm(s.e, tz())}</span>` : ''}
      <span class="title">${esc(s.n)}</span>
      <span class="meta">${esc(roomOf(s))}${s.c.length ? ` · ${nTalks(s.c.length)}` : ''}</span>
      ${why ? `<span class="why">${wildcard ? `<b>${t('Wildcard')} · </b>` : ''}${esc(t(why))}</span>` : ''}
      <span class="badges">${badges(s)}</span>
    </a>
    ${showKkuk ? kkukButton(s) : ''}
  </li>`;
}

function footer() {
  const c = app.programme.conf;
  return `<footer class="foot">
    <p>${t('Programme data © ACM {conf}, licensed under {licence}.', { conf: esc(c.short), licence: '<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener">CC BY-NC-SA 4.0</a>' })}</p>
    <p><a href="#/about">${t('About, privacy &amp; data')}</a>${c.a11y ? ` · <a href="${esc(c.a11y)}" rel="noopener" target="_blank">${t('Venue accessibility')}</a>` : ''} · ${t('No account, no tracking: your plan stays on this device.')}</p>
  </footer>`;
}

function editionNote() {
  const note = EDITIONS[app.edition]?.note;
  return note ? `<p class="note" role="note">${esc(t(note))}</p>` : '';
}

// ---------- views ----------
function comfortChips(compact = false) {
  const on = app.state.prefs.comfort || [];
  return `<fieldset class="chips comfort ${compact ? 'compact' : ''}"><legend class="sr">${t('Make it work for me')}</legend>
    ${Object.entries(COMFORT)
      .map(([k, v]) => `<label class="chip"><input type="checkbox" name="comfort" value="${k}" ${on.includes(k) ? 'checked' : ''}><span>${esc(t(v.label))}</span></label>`)
      .join('')}
  </fieldset>
  <label class="sel lang-sel">${t('My language')} <select name="lang">${LANGUAGES.map((l) => `<option value="${esc(l)}" ${aiLang() === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
  <p class="fine">${aiLang() !== 'English' ? t('Your AI will answer in {lang}, and write openers in English with a {lang} translation. Your card stays in English, with “Happy to chat in”.', { lang: esc(aiLang()) }) : t('Your AI can answer in any of 24 languages. Pick yours here or at the top of the screen.')}</p>`;
}

function ledgerSummary() {
  const n = (app.state.ledger || []).length;
  return n ? tn(n, '<b class="num">{n}</b> thing left this phone, all by your choice.', '<b class="num">{n}</b> things left this phone, all by your choice.') : t('Nothing has left this phone yet.');
}

// Home is for using Kkuk, not reading about it. First visit: three ways in. After that: today.
function viewHome() {
  const prof = app.state.prefs.profile;
  if (!prof && !pickedIds().length && !app.state.demo) return viewWelcome();
  return viewToday();
}

function viewWelcome() {
  const c = app.programme.conf;
  return `
  <header class="hero">
    <div class="hero-ring" aria-hidden="true">${ringSvg()}</div>
    <div class="hero-text">
      <p class="eyebrow">${t('Kkuk for {conf}', { conf: esc(c.short) })}</p>
      <h1>${t('Your AI already knows you.')}</h1>
      <p class="hero-sub">${t('Let it introduce you, plan your week, and meet other people’s AIs before you do.')}</p>
    </div>
    <div class="hero-kkuki">${kkukiSvg('basic', 'tie', 86)}</div>
  </header>
  ${editionNote()}
  <div class="demo-cta"><button type="button" class="btn primary wide" data-act="demo-on">${t('See it in 10 seconds: try an example attendee')}</button></div>
  <div class="start">
    <a class="btn primary" href="#/ai">${t('Let my AI introduce me')}</a>
    <a class="btn" href="#/browse">${t('Browse sessions')}</a>
  </div>
  <p class="center how-link"><a href="#/how">${t('How Kkuk works')} ${arw()}</a></p>
  ${footer()}`;
}

// "Now" during CHI is the real clock. Outside CHI, Kkuk previews a conference day as if it were happening.
function todayClock() {
  const ds = days();
  const real = dayKey(Date.now(), tz());
  if (ds.includes(real)) return { day: app.homeDay || real, now: app.homeDay && app.homeDay !== real ? null : Date.now(), live: true };
  const mine = pickedIds().map((id) => app.byId.get(id)).sort((x, y) => x.s - y.s);
  const day = app.homeDay || (mine[0] ? dayKey(mine[0].s, tz()) : ds[0]);
  const onDay = (list) => list.filter((x) => dayKey(x.s, tz()) === day);
  const first = onDay(mine)[0] || onDay(app.programme.sessions.filter((x) => x.c.length).sort((x, y) => x.s - y.s))[0];
  return { day, now: first ? first.s + 10 * 60000 : null, live: false };
}
const inMin = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? t('in {m} min', { m }) : m % 60 ? t('in {h} h {m} min', { h: Math.floor(m / 60), m: m % 60 }) : t('in {h} h', { h: m / 60 });
};

function viewToday() {
  const c = app.programme.conf;
  const ds = days();
  const { day, now, live } = todayClock();
  const prof = app.state.prefs.profile;
  const onDay = (x) => dayKey(x.s, tz()) === day;
  const mine = pickedIds().map((id) => app.byId.get(id)).filter(onDay).sort((x, y) => x.s - y.s || x.e - y.e);
  const clock = now ?? -Infinity;
  const current = mine.filter((x) => x.s <= clock && clock < x.e);
  const next = mine.find((x) => x.s > clock);
  const big = current[0] || next;

  // Open slots ahead: a talk slot today with nothing planned, and your best match in it.
  const slotStarts = [...new Set(app.programme.sessions.filter((x) => x.c.length && onDay(x)).map((x) => x.s))].sort((x, y) => x - y);
  const open = slotStarts
    .filter((st) => st >= clock && !mine.some((m) => m.s <= st && st < m.e))
    .map((st) => {
      const best = app.programme.sessions.filter((x) => x.s === st && x.c.length).sort((x, y) => (app.scores.get(y.id) || 0) - (app.scores.get(x.id) || 0))[0];
      return best && (app.scores.get(best.id) || 0) > 0 ? { at: st, s: best, open: true } : null;
    })
    .filter(Boolean)
    .slice(0, 3);
  const timeline = [...mine.map((x) => ({ at: x.s, s: x })), ...open].sort((x, y) => x.at - y.at);
  const tl = (row) => {
    const x = row.s;
    if (row.open)
      return `<li class="tl open"><span class="tl-time num">${hm(x.s, tz())}</span><div class="tl-body"><span class="tl-tag">${t('Open slot · your best match')}</span><a href="#/s/${x.id}">${esc(x.n)}</a><small>${esc(roomOf(x))}</small></div>${kkukButton(x, 'small')}</li>`;
    const state = app.state.stamps[x.id] ? 'done' : x.e <= clock ? 'past' : x.s <= clock ? 'now' : '';
    return `<li class="tl ${state}"><span class="tl-time num">${hm(x.s, tz())}</span><div class="tl-body">${state === 'now' ? `<span class="tl-tag now">${t('Now')}</span>` : ''}<a href="#/s/${x.id}">${esc(x.n)}</a><small>${esc(roomOf(x))}</small></div><span class="tl-mark" aria-label="${app.state.stamps[x.id] ? t('Stamped') : ''}">${app.state.stamps[x.id] ? '꾹' : ''}</span></li>`;
  };

  // People you may run into today, from the plans they chose to share.
  const todayIds = new Set(app.programme.sessions.filter(onDay).map((x) => x.id));
  const myIds = new Set(mine.map((x) => x.id));
  const people = Object.entries(app.state.people || {})
    .map(([key, x]) => {
      const where = x.ids.map(Number).filter((id) => todayIds.has(id)).map((id) => app.byId.get(id)).filter(Boolean).sort((p, q) => p.s - q.s);
      const up = where.filter((w) => w.e > clock);
      const both = up.find((w) => myIds.has(w.id));
      return { key, x, at: both || up[0], both: !!both };
    })
    .filter((p) => p.at)
    .sort((p, q) => q.both - p.both || p.at.s - q.at.s)
    .slice(0, 3);

  const bigCard = big
    ? `<section class="now-card ${current.length ? 'is-now' : ''}">
        <p class="now-when num">${current.length ? t('Now · until {time}', { time: hm(big.e, tz()) }) : `${t('Next · {time}', { time: hm(big.s, tz()) })}${now ? ` · ${inMin(big.s - clock)}` : ''}`}</p>
        <h2><a href="#/s/${big.id}">${esc(big.n)}</a></h2>
        <p class="now-room">${esc(roomOf(big))}</p>
        ${current.length > 1 ? `<p class="now-also">${t('Also now in your plan: {sessions}. Pick one.', { sessions: current.slice(1).map((x) => `<a href="#/s/${x.id}">${esc(x.n)}</a>`).join(', ') })}</p>` : ''}
        ${peopleAt(big.id).length ? `<p class="now-also">${t('{names} will be there too.', { names: esc(peopleAt(big.id).join(', ')) })}</p>` : ''}
        <div class="row">
          ${current.length ? `<button type="button" class="btn now-stamp ${app.state.stamps[big.id] ? 'on' : ''}" data-act="stamp" data-id="${big.id}" aria-pressed="${!!app.state.stamps[big.id]}"><span aria-hidden="true">꾹</span> ${app.state.stamps[big.id] ? t('Stamped') : t('I’m here')}</button>` : ''}
          <a class="btn ${current.length ? '' : 'primary'}" href="#/s/${big.id}">${t('Details')}</a>
          ${current.length && next ? `<span class="now-then num">${t('Then {time}', { time: hm(next.s, tz()) })} · ${esc(roomOf(next))}</span>` : ''}
        </div>
      </section>`
    : `<section class="now-card empty">
        <p class="now-when">${mine.length ? t('Done for today') : t('Nothing planned this day')}</p>
        <h2>${mine.length ? t('Nothing left in your plan today.') : t('Your day is open.')}</h2>
        <div class="row"><a class="btn primary" href="#/ai">${t('Ask my AI')}</a><a class="btn" href="#/browse?d=${day}">${t('Browse this day')}</a></div>
      </section>`;

  return `
  <header class="today-head">
    <div>
      <p class="eyebrow">${t('Kkuk for {conf}', { conf: esc(c.short) })}</p>
      <h1>${live && !app.homeDay ? t('Today') : dayLabel(day, true)}</h1>
      <p class="sub num">${live && !app.homeDay ? `${dayLabel(day, true)} · ` : ''}${t('Day {n} of {total}', { n: ds.indexOf(day) + 1, total: ds.length })}</p>
    </div>
    <a class="me-chip" href="#/me" aria-label="${prof ? t('Show my card and QR code') : t('Make my card')}">${kkukiSvg('happy', 'tie', 44)}<span>${prof ? t('My card') : t('Make card')}</span></a>
  </header>
  ${live ? editionNote() : `<p class="note" role="note">${t('Preview with the real {conf} programme, as if it were {time} on this day. During the conference this screen runs on the real clock.', { conf: esc(c.short), time: `<b class="num">${now ? hm(now, tz()) : '09:00'}</b>` })}</p>`}
  <nav class="day-chips" aria-label="${t('Conference days')}">${ds.map((d) => `<button type="button" class="chip-btn ${d === day ? 'on' : ''}" data-act="home-day" data-day="${d}" aria-pressed="${d === day}">${dayLabel(d)}</button>`).join('')}</nav>
  ${bigCard}
  ${
    timeline.length
      ? `<section class="card"><h2 class="h-small">${t('Your day')}</h2><ol class="timeline">${timeline.map(tl).join('')}</ol>
         ${mine.length ? `<p class="fine"><a href="#/plan">${t('Whole plan')} ${arw()}</a></p>` : ''}</section>`
      : ''
  }
  ${
    people.length
      ? `<section class="card"><h2 class="h-small">${t('Say hi today')}</h2><ul class="hi-list">${people
          .map(
            (p) => `<li><b>${esc(p.x.profile.name || t('Someone you met'))}</b> <span class="fine">${t(p.both ? 'You’ll both be at {session}' : 'Will be at {session}', { session: `<a href="#/s/${p.at.id}">${esc(p.at.n)}</a>` })} · ${hm(p.at.s, tz())}</span>
              ${p.x.allowAi === false ? `<span class="fine">${t('Prefers no AI intros')}</span>` : `<a class="hi-go" href="#/people">${t('AI Hi')} ${arw()}</a>`}</li>`,
          )
          .join('')}</ul></section>`
      : ''
  }
  <nav class="quick" aria-label="${t('Quick actions')}">
    <a href="#/me">${prof ? t('Show my QR') : t('Make my card')}</a>
    <a href="#/browse?d=${day}">${t('Browse this day')}</a>
    <a href="#/people">${t('People')}</a>
    <a href="#/how">${t('How it works')}</a>
  </nav>
  ${footer()}`;
}

// The explainer lives here, one tap from Home, so Home can be the app.
function viewHow() {
  const ids = pickedIds();
  const prof = app.state.prefs.profile;
  const nPeople = Object.keys(app.state.people || {}).length;
  const maxParallel = Math.max(...countBySlot().values());
  return `
  <header class="page-head"><p class="eyebrow">${t('Bring your own AI')}</p><h1>${t('How Kkuk works')}</h1>
    <p class="sub">${t('A conference app can’t run a personal AI for you. The AI you already talk to every day knows you. Kkuk writes the prompts, and turns its answers into your card, your plan and your introductions.')}</p></header>
  <section class="kicks" aria-label="${t('What Kkuk does')}">
    <a class="kick" href="${prof ? '#/me' : '#/ai'}">
      <span class="kick-n num">1</span>
      <h2>${t('Your AI introduces you')}</h2>
      <p>${t('The AI that knows you writes your attendee card, in your voice. A badge test checks it before anyone sees it.')}</p>
      <span class="kick-go">${prof ? t('Open my card') : t('Let my AI introduce me')} ${arw()}</span>
    </a>
    <a class="kick" href="${ids.length ? '#/plan' : '#/ai'}">
      <span class="kick-n num">2</span>
      <h2>${t('Your AI plans your week')}</h2>
      <p>${t('Up to {n} sessions run at once. Your AI picks one per slot, with a reason, and one wildcard outside your bubble.', { n: `<b class="num">${maxParallel}</b>` })}</p>
      <span class="kick-go">${ids.length ? t('My plan ({n})', { n: ids.length }) : t('Plan my week')} ${arw()}</span>
    </a>
    <a class="kick hot" href="#/people">
      <span class="kick-n num">3</span>
      <h2>${t('AI Hi!')} <small class="kick-sub">${t('Your AIs say hi first')}</small></h2>
      <p>${t('Swap cards by QR. Your AI reads theirs, written by their AI, and tells you where you connect and how to say hi.')}</p>
      <span class="kick-go">${nPeople ? t('My people ({n})', { n: nPeople }) : t('How it works')} ${arw()}</span>
    </a>
    <a class="kick shield" href="#/privacy">
      <span class="kick-n" aria-hidden="true">🔒</span>
      <h2>${t('Keep your own data')}</h2>
      <p>${t('No account, no server. Every prompt shows a receipt.')} ${ledgerSummary()}</p>
      <span class="kick-go">${t('What left this phone')} ${arw()}</span>
    </a>
  </section>
  <p class="fine center stamp-note">${t('And when you make it to a session, press {kkuk} (kkuk): a stamp, like in a passport.', { kkuk: '<b>꾹</b>' })}</p>
  ${app.state.demo || prof ? '' : `<div class="demo-cta"><button type="button" class="btn primary wide" data-act="demo-on">${t('See it in 10 seconds: try an example attendee')}</button></div>`}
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
  const byDay = new Map();
  for (const s of app.programme.sessions) {
    const sc = overall.get(s.id) || 0;
    if (!s.c.length || !sc) continue;
    const k = dayKey(s.s, tz());
    if (!byDay.has(k)) byDay.set(k, new Map());
    const slots = byDay.get(k);
    if (!slots.has(s.s) || slots.get(s.s).sc < sc) slots.set(s.s, { s, sc });
  }
  const picks = {};
  let first = null;
  for (const [, slots] of [...byDay].sort().slice(0, 3)) {
    const best = [...slots.values()].sort((a, b) => b.sc - a.sc).slice(0, 3).sort((a, b) => a.s.s - b.s.s);
    for (const { s } of best) {
      const tag = profile.tags.map((t) => [t, score(idx, t).get(s.id) || 0]).sort((a, b) => b[1] - a[1])[0];
      picks[s.id] = { at: Date.now(), why: `Example reason: one of the closest matches to #${tag[1] ? tag[0] : profile.tags[0]} that day.` };
      first ??= s.id;
    }
  }
  const pickIds = Object.keys(picks).map(Number);
  const alex = { name: 'Alex (example)', tagline: 'I design checkout flows that don’t trick people', tags: ['dark patterns', 'e-commerce', 'design ethics'], ask: 'my audit of 200 shopping apps', seek: 'psychologists who model how people choose', langs: ['English', '한국어', 'Deutsch'] };
  const sam = { name: 'Sam (example)', tagline: 'Accessible maps for blind travellers', tags: ['accessibility', 'navigation'], ask: 'audio wayfinding', seek: 'people testing with real users' };
  app.state = {
    demo: true,
    picks,
    stamps: first ? { [first]: Date.now() } : {},
    people: {
      [cardKey(alex)]: { profile: alex, ids: pickIds.slice(0, 2), allowAi: true, at: Date.now() },
      [cardKey(sam)]: { profile: sam, ids: [], allowAi: false, at: Date.now() - 1 },
    },
    ledger: [],
    prefs: { interests: '', pace: 'balanced', days: [], name: 'Mina', lang: '한국어', profile, comfort: ['smalltalk', 'english', 'first'], share: { plan: false, ai: true, exp: 'week' } },
    aiNote: 'Example advice: the poster sessions are the easiest place to meet people one to one.',
  };
  persist();
  refreshScores();
  toast(t('This is Mina’s example. Look around: card, plan, people.'));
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
  toast(t('Example cleared. Your own data is back.'));
  location.hash = '#/';
  render();
}

// Stored in English (with the name apart) so the list reads in whatever language you switch to.
function logLeft(what, to, name) {
  app.state.ledger = [{ at: Date.now(), what, to, ...(name ? { name } : {}) }, ...(app.state.ledger || [])].slice(0, 40);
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
    <h1>${t('Browse')}</h1>
    <p class="sub">${hasInterests ? t('Sessions that match what you told Kkuk come first.') : t('Tip: <a href="#/ai">tell Kkuk what you care about</a> and matches float to the top.')}</p>
  </header>
  <nav class="daytabs" aria-label="${t('Conference days')}">
    ${ds
      .map((d) => `<a href="#/browse?d=${d}" class="${d === day ? 'on' : ''}" ${d === day ? 'aria-current="page"' : ''}><span>${dowShort(d)}</span><b class="num">${dayNum(d)}</b></a>`)
      .join('')}
  </nav>
  <div class="filters">
    <label class="search"><span class="sr">${t('Search sessions, talks, authors or rooms')}</span>
      <input id="q" type="search" placeholder="${t('Search titles, authors, rooms…')}" value="${esc(q.q || '')}" autocomplete="off"></label>
    <label class="sel"><span class="sr">${t('Session type')}</span>
      <select id="type"><option value="">${t('All types')}</option>${[...typesHere]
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
  if (!sess.length) return `<p class="empty">${text2 ? t('Nothing matches “{q}” all week.', { q: esc(text2) }) : t('Nothing on {day}.', { day: dayLabel(day, true) })}</p>`;
  const head = text2 ? `<p class="fine" role="status">${tn(sess.length, '{n} session matches “{q}” across the week.', '{n} sessions match “{q}” across the week.', { q: esc(text2) })}</p>` : '';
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
          <small>${tn(list.length, '{n} session at once', '{n} sessions at once')}${matches ? ` · <b class="m">${tn(matches, '{n} matches you', '{n} match you')}</b>` : ''}${mine ? ` · <b class="p">${t('{n} in plan', { n: mine })}</b>` : ''}</small></h2>
        <ul class="slist">${shown.map((s) => sessionRow(s)).join('')}</ul>
        ${open ? '' : `<button type="button" class="more" data-act="more" data-key="${key}">${t('Show {n} more at {time}', { n: list.length - LIMIT, time: hm(start, tz()) })}</button>`}
      </section>`;
    })
    .join('');
}

async function viewSession(id) {
  const s = app.byId.get(Number(id));
  if (!s) return `<p class="empty">${t('That session isn’t in this programme.')} <a href="#/browse">${t('Browse sessions')}</a></p>`;
  const ty = typeOf(s);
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
        <h3>${esc(c.ti)}${c.aw === 'B' ? ` <span class="badge best">${t('Best paper')}</span>` : c.aw === 'H' ? ` <span class="badge hm">${t('Honorable mention')}</span>` : ''}</h3>
        <p class="authors">${esc(shortAuthors(c.a, 8))}${c.af ? ` · <i>${esc(c.af)}</i>` : ''}</p>
        ${abs[cid] ? `<details><summary>${t('Abstract')}</summary><p>${esc(abs[cid])}</p></details>` : ''}
        ${c.doi ? `<a class="doi" href="${esc(c.doi)}" rel="noopener" target="_blank">${t('Open in ACM DL')} ↗</a>` : ''}
      </li>`;
    })
    .join('');
  return `
  <p class="back"><a href="javascript:history.back()">← ${t('Back')}</a></p>
  <article class="session">
    <header class="session-head">
      <span class="type" style="--type:${esc(ty.c || '#8a94c7')}">${esc(ty.n)}</span>
      <h1>${esc(s.n)}</h1>
      <p class="when num">${dayLabel(dayKey(s.s, tz()), true)} · ${hm(s.s, tz())}–${hm(s.e, tz())}</p>
      <p class="where">${esc(roomOf(s))}</p>
      ${s.d ? `<p class="desc">${esc(s.d)}</p>` : ''}
      <div class="row">${kkukButton(s, 'big')}
        <button type="button" class="btn stamp-btn ${stampedAt ? 'on' : ''}" data-act="stamp" data-id="${s.id}" aria-pressed="${!!stampedAt}">
          ${stampedAt ? `${t('Stamped')} ✓` : t('I was here')}</button>
        <a class="btn ghost" href="#/ics/${s.id}" data-act="ics-one" data-id="${s.id}">${t('Calendar')}</a>
      </div>
      ${stampedAt ? `<div class="stamp-big" aria-hidden="true">${stampSvg('꾹')}</div>` : ''}
      ${pick?.why ? `<p class="why-box"><b>${pick.wildcard ? `${t('Wildcard')}. ` : ''}${t('Why your AI picked it:')}</b> ${esc(pick.why)}</p>` : ''}
      ${peopleAt(s.id).length ? `<p class="fine people-here"><b>${t('From your people:')}</b> ${t('{names} plan to be here.', { names: esc(peopleAt(s.id).join(', ')) })}</p>` : ''}
      ${clash.length ? `<p class="warn-box">${t('Same time as {sessions} in your plan.', { sessions: clash.map((o) => `<a href="#/s/${o.id}">${esc(o.n)}</a>`).join(', ') })}</p>` : ''}
    </header>
    ${talks ? `<h2 class="h-small">${nTalks(s.c.length)}</h2><ol class="talks">${talks}</ol>` : ''}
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
    <p class="eyebrow">${t('Bring your own AI')}</p>
    <h1>${t('Your AI already knows you.')}</h1>
    <p class="sub">${t('Kkuk doesn’t run an AI of its own, so it can’t pretend to know you. The AI you talk to every day can. Let it introduce you, then let it plan your CHI. Kkuk just turns its words into your card and your plan.')}</p>
  </header>

  <section class="card step comfort-card">
    <h2><span class="n num">1</span> ${t('Make it work for me')} <small class="opt">${t('optional')}</small></h2>
    <p class="fine">${t('Every prompt below adapts to what you pick. Your AI does the adapting; this stays on your phone.')}</p>
    ${comfortChips()}
  </section>

  <section class="card step" id="step1">
    <h2><span class="n num">2</span> ${t('Let your AI introduce you')}</h2>
    <p class="fine">${t('Copy this prompt into the AI that knows you best (one with memory or your past chats works best). It writes your attendee card: a tagline, interest tags, a conversation starter.')}</p>
    <div class="row"><button type="button" class="btn primary" data-act="copy-intro">${t('Copy intro prompt')}</button>${aiLinks('intro')}</div>
    ${receipt([t('The intro prompt: the conference, the card format, and privacy rules your AI must follow'), p.comfort?.length ? t('Your “make it work for me” choices') : null].filter(Boolean), [t('Nothing else about you: your AI fills that in from what it already knows')])}
    <details class="peek"><summary>${t('See the intro prompt')}</summary><pre>${esc(profilePrompt(app.programme.conf))}</pre></details>
    <label for="intro-reply" class="lbl">${t('Paste your AI’s answer')}</label>
    <textarea id="intro-reply" rows="4" placeholder="${t('Paste the whole answer. Extra text around the JSON is fine.')}"></textarea>
    <button type="button" class="btn primary wide" data-act="read-intro">${t('Make my card')}</button>
    <div id="intro-out">${prof ? cardHtml(prof, { mine: true, compact: true }) + `<p class="fine center"><a href="#/me">${t('Open, edit or share your card')} ${arw()}</a></p>` : ''}</div>
    <details class="peek"><summary>${t('Rather write it yourself?')}</summary>
      <label for="interests" class="sr">${t('Your interests')}</label>
      <textarea id="interests" rows="4" placeholder="${t('e.g. Psychology + data science. Consumer decision-making, persuasion and dark patterns, LLM agents that simulate users.')}">${esc(p.interests)}</textarea>
    </details>
  </section>

  <form class="card step" id="ai-form">
    <h2><span class="n num">3</span> ${t('Shape your week')}</h2>
    <fieldset class="chips"><legend>${t('How full should your days be?')}</legend>
      ${Object.entries(PACES)
        .map(([k, v]) => `<label class="chip"><input type="radio" name="pace" value="${k}" ${p.pace === k ? 'checked' : ''}><span>${t(v.label)} <small>${t(v.hint)}</small></span></label>`)
        .join('')}
    </fieldset>
    <fieldset class="chips"><legend>${t('Days you are there')}</legend>
      ${ds.map((d) => `<label class="chip"><input type="checkbox" name="day" value="${d}" ${chosen.includes(d) ? 'checked' : ''}><span>${dayLabel(d)}</span></label>`).join('')}
    </fieldset>
    <button class="btn primary wide" type="submit">${t('Make my schedule prompt')}</button>
  </form>

  <section class="card step" id="step2" ${app.lastPrompt ? '' : 'hidden'}>
    <h2><span class="n num">4</span> ${t('Ask your AI for a plan')}</h2>
    <p id="shortlist-info" class="fine">${app.lastPromptInfo || ''}</p>
    ${receipt(
      [prof ? t('Your card’s tagline, tags and “I’d love to meet”') : null, p.interests.trim() ? t('What you typed about your interests') : null, t('Your pace and days'), p.comfort?.length || aiLang() !== 'English' ? t('Your “make it work for me” choices and language') : null, t('About 90 session titles from the public programme')].filter(Boolean),
      [t('Not your name, your plan, your stamps or the people you met')],
    )}
    <div class="row"><button type="button" class="btn primary" data-act="copy-prompt">${t('Copy schedule prompt')}</button>${aiLinks('schedule')}</div>
    <details class="peek"><summary>${t('See exactly what you are copying')}</summary><pre id="prompt-text">${esc(app.lastPrompt || '')}</pre></details>
  </section>

  <section class="card step" id="step3" ${app.lastPrompt || r ? '' : 'hidden'}>
    <h2><span class="n num">5</span> ${t('Paste the plan')}</h2>
    <label for="reply" class="sr">${t('Your AI’s answer')}</label>
    <textarea id="reply" rows="4" placeholder="${t('Paste your AI’s whole answer here. Extra text around the JSON is fine.')}">${esc(app.lastReplyText || '')}</textarea>
    <button type="button" class="btn primary wide" data-act="read-reply">${t('Read the plan')}</button>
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
        <p class="pcard-eyebrow">${mine ? t('My card · written by my AI') : t('Attendee card')}</p>
        <h2 class="pcard-name">${esc(pr.name || name || (mine ? t('Me') : t('A fellow attendee')))}</h2>
      </div>
    </div>
    ${pr.tagline ? `<p class="pcard-tagline">“${esc(pr.tagline)}”</p>` : ''}
    ${pr.tags.length ? `<ul class="pcard-tags">${pr.tags.map((t) => `<li>#${esc(t)}</li>`).join('')}</ul>` : ''}
    ${pr.ask ? `<p class="pcard-line"><b>${t('Ask me about')}</b> ${esc(pr.ask)}</p>` : ''}
    ${pr.seek ? `<p class="pcard-line"><b>${t('I’d love to meet')}</b> ${esc(pr.seek)}</p>` : ''}
    ${pr.langs.length ? `<p class="pcard-line"><b>${t('Happy to chat in')}</b> ${pr.langs.map(esc).join(' · ')}</p>` : ''}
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
  return `<div class="receipt" role="note" aria-label="${t('What leaves this device')}">
    <p class="receipt-h">${t('Receipt · what leaves this device')}</p>
    <ul>${inItems.map((x) => `<li class="in">${x}</li>`).join('')}${outItems.map((x) => `<li class="out">${x}</li>`).join('')}</ul>
    ${note ? `<p class="receipt-note">${note}</p>` : ''}
  </div>`;
}

function shareReceipt(o) {
  const pr = app.state.prefs.profile || {};
  return receipt(
    [t('Your card: {fields}', { fields: [t('name'), t('tagline'), t('tags'), t('ask me about'), t('I’d love to meet')].filter((f, i) => [pr.name, pr.tagline, pr.tags?.length, pr.ask, pr.seek][i]).join(', ') }), o.plan ? tn(pickedIds().length, 'Your plan: {n} session (when and where you’ll be)', 'Your plan: {n} sessions (when and where you’ll be)') : null, `${o.ai ? t('Your choices: AI intros allowed') : t('Your choices: AI intros not allowed')}, ${o.exp === 'never' ? t('no expiry') : t('expires {when}', { when: t(EXPIRY[o.exp].label) })}`].filter(Boolean),
    [o.plan ? null : t('Not your plan'), t('Not your interests text, stamps or the people you met')].filter(Boolean),
    t('The link itself is the card: there is no server copy to delete. Expiry is respected by Kkuk, but anyone can still read an old link.'),
  );
}

// The badge test's advice, in your language.
function adviceText(f) {
  const vars = { field: t(f.fieldLabel), what: t(f.label), match: f.match };
  return f.level === 'high'
    ? t('Your {field} contains {what} (“{match}”). Cards are public to anyone who scans them. Remove it unless you are sure.', vars)
    : t('Your {field} mentions {what} (“{match}”). If that is your research topic, keep it. If it is about you personally, think twice: anyone who scans your card will see it.', vars);
}
function badgeBox(prof) {
  const found = badgeTest(prof);
  if (!found.length) return `<p class="guard ok" role="status"><b>${t('Badge test passed.')}</b> ${t('No contact details, confidential work or personal sensitive details found.')}</p>`;
  return `<div class="guard warn" role="status"><p>${tn(found.length, '<b>Badge test: {n} thing to look at</b> before anyone scans your card.', '<b>Badge test: {n} things to look at</b> before anyone scans your card.')}</p>
    <ul>${found.map((f) => `<li class="${f.level}">${esc(adviceText(f))}</li>`).join('')}</ul>
    <p class="fine">${t('Checked on your phone. Kkuk never blocks you: it’s your card.')} <a href="#/me">${t('Edit my card')}</a></p></div>`;
}

function viewMe() {
  const prof = app.state.prefs.profile;
  if (!prof)
    return `<header class="page-head"><h1>${t('My card')}</h1></header>
    <section class="card empty-plan">${kkukiSvg('basic', 'tie', 80)}
      <p>${t('Your card is written by your own AI: how you want other attendees to see you.')}</p>
      <div class="row"><a class="btn primary" href="#/ai">${t('Let my AI introduce me')}</a></div></section>${footer()}`;
  const o = shareOpts();
  const url = myCardUrl();
  let qr = '';
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, 'L');
    q.addData(url);
    q.make();
    qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: t('QR code for my Kkuk card') });
  } catch {
    qr = '';
  }
  const pr = cleanProfile(prof);
  return `
  <header class="page-head"><h1>${t('My card')}</h1>
    <p class="sub">${t('Show it, swap it, put it on your badge. You choose what it carries.')}</p></header>
  ${cardHtml(pr, { mine: true })}
  ${badgeBox(pr)}
  <form class="card share-opts" id="share-opts">
    <h2 class="h-small">${t('What my card shares')}</h2>
    <label class="toggle"><input type="checkbox" name="plan" ${o.plan ? 'checked' : ''}><span><b>${t('Include my plan')}</b><small>${t('Anyone who scans it sees when and where you’ll be. Off by default.')}</small></span></label>
    <label class="toggle"><input type="checkbox" name="ai" ${o.ai ? 'checked' : ''}><span><b>${t('OK to ask their AI about me')}</b><small>${t('Lets people use “AI Hi” with your card. Their AI is told not to look you up or remember you.')}</small></span></label>
    <label class="sel">${t('Card expires')} <select name="exp">${Object.entries(EXPIRY)
      .map(([k, v]) => `<option value="${k}" ${o.exp === k ? 'selected' : ''}>${t(v.label)}</option>`)
      .join('')}</select></label>
    ${shareReceipt(o)}
  </form>
  ${qr ? `<div class="qr card"><div class="qr-img">${qr}</div><p class="fine">${o.plan ? t('Let someone scan this to get your card and plan. They can keep it in their People.') : t('Let someone scan this to get your card. They can keep it in their People.')}</p></div>` : ''}
  <div class="row actions"><button type="button" class="btn primary" data-act="share-card">${t('Share my card')}</button><a class="btn" href="#/people">${t('My people')}</a></div>
  <details class="card peek" id="edit-card" ${badgeTest(pr).length ? 'open' : ''}><summary>${t('Edit my card')}</summary>
    <p class="fine">${t('Your card stays in English so everyone at the conference can read it.')}</p>
    <form id="card-form" class="edit-card">
      <label>${t('Name')}<input name="name" maxlength="30" value="${esc(pr.name)}"></label>
      <label>${t('Tagline')}<input name="tagline" maxlength="90" value="${esc(pr.tagline)}"></label>
      <label>${t('Tags (comma separated)')}<input name="tags" value="${esc(pr.tags.join(', '))}"></label>
      <label>${t('Ask me about')}<input name="ask" maxlength="90" value="${esc(pr.ask)}"></label>
      <label>${t('I’d love to meet')}<input name="seek" maxlength="90" value="${esc(pr.seek)}"></label>
      <label>${t('Happy to chat in (comma separated)')}<input name="langs" value="${esc(pr.langs.join(', '))}"></label>
      <button class="btn primary" type="submit">${t('Save card')}</button>
    </form>
  </details>
  ${footer()}`;
}

const noAiText = (p) => (p.name ? t('{name} prefers not to be looked up with AI. Say hi in person!', { name: esc(p.name) }) : t('They prefer not to be looked up with AI. Say hi in person!'));
const expired = (card) => card.expires && Date.now() > card.expires * 86400000;

function viewCard(payload) {
  const card = decodeCard(payload);
  if (!card) return `<p class="empty">${t('This card link looks broken. Ask for it again.')}</p>${footer()}`;
  if (expired(card))
    return `<section class="card empty-plan">${kkukiSvg('sleepy', 'none', 70)}<h1>${t('This card has expired')}</h1><p>${t('Its owner chose to share it only until {date}. Kkuk respects that.', { date: new Date(card.expires * 86400000).toLocaleDateString(locale()) })}</p></section>${footer()}`;
  const ids = card.ids.filter((id) => app.byId.has(id));
  const list = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s);
  const mine = app.state.prefs.profile || { tags: [] };
  const common = inCommon(mine, card.profile, pickedIds(), ids);
  const key = cardKey(card.profile);
  const kept = !!app.state.people[key];
  const newOnes = list.filter((s) => !picked(s.id));
  app.pendingCard = card;
  return `
  <header class="page-head"><p class="eyebrow">${t('Shared with Kkuk')}</p><h1 class="sr">${card.profile.name ? t('{name}’s card', { name: esc(card.profile.name) }) : t('A shared card')}</h1></header>
  ${cardHtml(card.profile)}
  ${
    common.tags.length || common.sessions.length || common.langs?.length
      ? `<p class="why-box"><b>${t('You two:')}</b> ${[
          common.tags.length ? t('both into {tags}', { tags: common.tags.map((g) => '#' + esc(g)).join(' ') }) : '',
          common.sessions.length ? tn(common.sessions.length, 'both going to {n} session', 'both going to {n} sessions') : '',
          common.langs?.length ? t('you both speak {langs}', { langs: common.langs.map(esc).join(', ') }) : '',
        ]
          .filter(Boolean)
          .join(' · ')}</p>`
      : ''
  }
  ${card.allowAi ? meetBlock('pending') : `<p class="guard info">${noAiText(card.profile)}</p>`}
  <div class="row actions">
    <button type="button" class="btn ${kept ? '' : 'primary'}" data-act="keep-card" ${kept ? 'disabled' : ''}>${kept ? `${t('In your people')} ✓` : t('Kkuk this card')}</button>
    ${newOnes.length ? `<button type="button" class="btn" data-act="take-all" data-ids="${newOnes.map((s) => s.id).join(',')}">${tn(newOnes.length, 'Add their {n} session to my plan', 'Add their {n} sessions to my plan')}</button>` : ''}
  </div>
  <p class="fine">${card.expires ? t('Kept cards stay only on this phone and fade on {date}, as their owner chose.', { date: new Date(card.expires * 86400000).toLocaleDateString(locale()) }) : t('Kept cards stay only on this phone.')}</p>
  ${list.length ? `<h2 class="h-small">${t('Their plan')}</h2><ul class="slist">${list.map((s) => sessionRow(s, { showTime: true })).join('')}</ul>` : ''}
  ${footer()}`;
}

function viewPeople() {
  const people = Object.entries(app.state.people).sort((a, b) => b[1].at - a[1].at);
  const me = app.state.prefs.profile;
  const myIds = pickedIds();
  return `
  <header class="page-head"><h1>${t('People')}</h1>
    <p class="sub">${t('Cards you kkuk’d from other attendees. No server, no directory: you swap cards in person or by link, like business cards.')}</p></header>
  ${me ? `<div class="row actions"><a class="btn primary" href="#/me">${t('Show my card')}</a></div>` : `<div class="row actions"><a class="btn primary" href="#/ai">${t('Make my card with my AI')}</a></div>`}
  ${
    people.length
      ? people
          .map(([key, x]) => {
            const c = inCommon(me || { tags: [] }, x.profile, myIds, x.ids);
            const same = c.sessions.map((id) => app.byId.get(id)).filter(Boolean).sort((a, b) => a.s - b.s);
            return `<section class="person">${cardHtml(x.profile, { compact: true })}
              ${c.tags.length ? `<p class="fine">${t('Both into {tags}', { tags: c.tags.map((g) => '#' + esc(g)).join(' ') })}</p>` : ''}
              ${c.langs?.length ? `<p class="fine"><b>${t('You both speak {langs}.', { langs: c.langs.map(esc).join(', ') })}</b></p>` : ''}
              ${same.length ? `<p class="fine"><b>${t('Say hi at:')}</b> ${same.slice(0, 3).map((s) => `<a href="#/s/${s.id}">${esc(s.n)}</a> (${dayLabel(dayKey(s.s, tz()))} ${hm(s.s, tz())})`).join(', ')}</p>` : ''}
              ${x.allowAi === false ? `<p class="guard info">${noAiText(x.profile)}</p>` : `<details class="meet-d"><summary>${x.profile.name ? t('Ask my AI about {name}', { name: esc(x.profile.name) }) : t('Ask my AI about them')}</summary>${meetBlock(key)}</details>`}
              <p class="row"><button type="button" class="link danger" data-act="drop-card" data-key="${key}">${t('Remove card')}</button></p></section>`;
          })
          .join('')
      : `<section class="card empty-plan">${kkukiSvg('basic', 'none', 70)}<p>${t('No cards yet. At CHI, scan someone’s Kkuk QR, or open a card link they send you.')}</p>
        <ol class="steps left"><li>${t('You swap cards. Each was written by its owner’s own AI.')}</li><li>${t('Kkuk shows what you share and where you’ll both be.')}</li><li>${t('One tap: your AI, which knows you, reads their card and tells you how to say hi.')}</li></ol>
        ${app.state.demo ? '' : `<button type="button" class="btn primary" data-act="demo-on">${t('Try it with an example')}</button>`}</section>`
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
    .map(([k, v]) => `<button type="button" class="btn" data-act="open-ai" data-ai="${k}" data-which="${esc(which)}" aria-label="${t('Open {ai} with this prompt', { ai: v.label })}">${v.label} ↗</button>`)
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
    <h2 class="meet-h">${t('AI Hi!')} <small class="kick-sub">${t('Your AIs say hi first')}</small></h2>
    <p class="fine">${t('Their AI wrote this card. Yours knows you. Copy this into your AI and it tells you where you two connect and how to open the conversation.')}</p>
    ${receipt([t('Their card, which they chose to share and to allow AI intros for'), t('Sessions you will both attend, if they shared their plan'), t('Your card')], [t('No online lookup: your AI is told not to search for them'), t('No memory: your AI is told not to save them')])}
    <div class="row"><button type="button" class="btn primary" data-act="meet" data-key="${key}">${t('Copy AI Hi prompt')}</button>${aiButtons('meet:' + key)}</div>
  </section>`;
}

function peopleAt(id) {
  return Object.values(app.state.people)
    .filter((x) => x.ids.includes(Number(id)))
    .map((x) => x.profile.name || t('someone'));
}

function replyPreview(r) {
  if (!r.picks.length)
    return `<p class="warn-box">${t('I couldn’t find any session ids from this programme in that answer. Make sure you pasted the whole reply. If your AI invented ids, ask it: “Only use ids from the list.”')}</p>`;
  const sess = r.picks.map((p) => ({ p, s: app.byId.get(p.id) })).sort((a, b) => a.s.s - b.s.s);
  const clashes = new Set();
  for (let i = 0; i < sess.length; i++)
    for (let j = i + 1; j < sess.length; j++) if (overlaps(sess[i].s, sess[j].s)) (clashes.add(sess[i].s.id), clashes.add(sess[j].s.id));
  return `
    ${r.note ? `<p class="why-box"><b>${t('Your AI says:')}</b> ${esc(r.note)}</p>` : ''}
    <p class="fine">${[tn(sess.length, '{n} session found.', '{n} sessions found.'), r.unknown.length ? t('{n} unknown id(s) ignored.', { n: r.unknown.length }) : '', clashes.size ? t('{n} overlap: you can choose later in My plan.', { n: clashes.size }) : ''].filter(Boolean).join(' ')}</p>
    <ul class="slist">${sess.map(({ p, s }) => sessionRow(s, { why: p.why, wildcard: p.wildcard, showTime: true, showKkuk: false })).join('')}</ul>
    <button type="button" class="btn primary wide" data-act="accept-reply">${t('Kkuk all {n} into my plan', { n: sess.length })}</button>`;
}

function viewPlan() {
  const ids = pickedIds();
  if (!ids.length)
    return `<header class="page-head"><h1>${t('My plan')}</h1></header>
    <section class="card empty-plan">${kkukiSvg('sleepy', 'none', 80)}
      <p>${t('Nothing kkuk’d yet.')}</p>
      <div class="row"><a class="btn primary" href="#/ai">${t('Ask my own AI')}</a><a class="btn" href="#/browse">${t('Browse sessions')}</a></div></section>${footer()}`;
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
      return `<section class="pday"><h2 class="day-head">${dayLabel(d, true)} <small class="num">${nSess(list.length)}</small></h2>
      ${clusters
        .map((cl) =>
          cl.length === 1
            ? `<ul class="slist">${sessionRow(cl[0], { why: app.state.picks[cl[0].id]?.why, wildcard: app.state.picks[cl[0].id]?.wildcard, showTime: true })}</ul>`
            : `<div class="clash"><p class="clash-q"><b class="num">${hm(cl[0].s, tz())}</b> · ${t('{n} sessions at once. Which one would you regret missing more? Keep that one.', { n: cl.length })}</p>
              <ul class="slist">${cl.map((s) => sessionRow(s, { why: app.state.picks[s.id]?.why, wildcard: app.state.picks[s.id]?.wildcard, showTime: true })).join('')}</ul></div>`,
        )
        .join('')}</section>`;
    })
    .join('');
  return `
  <header class="page-head plan-head">
    <div><h1>${t('My plan')}</h1><p class="sub num">${nSess(ids.length)} · ${t('{n} stamped', { n: stamped })}</p></div>
    <div class="plan-stamps" aria-hidden="true">${stamped ? stampSvg(String(stamped)) : ''}</div>
  </header>
  ${app.state.aiNote ? `<p class="why-box"><b>${t('Your AI’s advice:')}</b> ${esc(app.state.aiNote)}</p>` : ''}
  <div class="row actions">
    <button type="button" class="btn primary" data-act="share">${t('Share my plan')}</button>
    <button type="button" class="btn" data-act="ics-all">${t('Add all to calendar')}</button>
  </div>
  <div id="share-box" class="card" hidden>
    <label for="share-name">${t('Your name on the shared plan (optional)')}</label>
    <input id="share-name" type="text" maxlength="30" value="${esc(app.state.prefs.profile?.name || app.state.prefs.name || '')}" placeholder="${t('e.g. Mina from Seoul')}">
    <p class="fine">${app.state.prefs.profile ? t('The link carries your card and the session numbers. Anyone with it sees your plan, can copy sessions into theirs and keep your card.') : `${t('The link carries your name, if you add one, and the session numbers. Anyone with it sees your plan and can copy sessions into theirs.')} <a href="#/ai">${t('Let your AI write your card')}</a>`}</p>
    <div class="row"><button type="button" class="btn primary" data-act="share-go">${t('Copy link')}</button></div>
  </div>
  ${daysHtml}
  ${
    stamped
      ? `<section class="card recap"><h2>${t('Your CHI, told by your AI')}</h2><p class="fine">${tn(stamped, 'You stamped {n} session. Send it to the AI that knows you: it writes your recap and the threads worth following up.', 'You stamped {n} sessions. Send them to the AI that knows you: it writes your recap and the threads worth following up.')}</p><div class="row"><button type="button" class="btn primary" data-act="recap">${t('Copy recap prompt')}</button>${aiButtons('recap')}</div></section>`
      : ''
  }
  <p class="center"><button type="button" class="link danger" data-act="clear">${t('Clear my plan')}</button></p>
  ${footer()}`;
}

function viewShared(edition, idsText, q) {
  const ids = decodeIds(idsText).filter((id) => app.byId.has(id));
  const name = (q.n || '').slice(0, 30);
  const list = ids.map((id) => app.byId.get(id)).sort((a, b) => a.s - b.s);
  const newOnes = list.filter((s) => !picked(s.id));
  return `
  <header class="page-head">
    <p class="eyebrow">${t('Shared with Kkuk')}</p>
    <h1>${name ? t('{name}’s plan', { name: esc(name) }) : t('A shared plan')}</h1>
    <p class="sub">${tn(list.length, '{n} session at {conf}. Kkuk the ones you like, or take them all.', '{n} sessions at {conf}. Kkuk the ones you like, or take them all.', { conf: esc(app.programme.conf.short) })}</p>
  </header>
  ${list.length ? `<div class="row actions"><button type="button" class="btn primary" data-act="take-all" data-ids="${newOnes.map((s) => s.id).join(',')}" ${newOnes.length ? '' : 'disabled'}>${newOnes.length ? t('Add {n} to my plan', { n: newOnes.length }) : t('All already in your plan')}</button></div>` : `<p class="empty">${t('This link has no sessions from this programme.')}</p>`}
  <ul class="slist">${list.map((s) => sessionRow(s, { showTime: true })).join('')}</ul>
  ${footer()}`;
}

function viewAbout() {
  const c = app.programme.conf;
  const live = app.live;
  return `
  <header class="page-head"><h1>${t('About Kkuk for CHI')}</h1></header>
  <section class="card prose">
    <p>${t('<b>Kkuk</b> (꾹, the sound of pressing a stamp firmly) started as a Korean web service that turns a trip plan made with your own AI into a phone-friendly page. This is its conference edition.')}</p>
    <p>${t('Big conferences overload choice: at CHI, dozens of sessions run in parallel. Kkuk keeps the choosing with you and the AI you already trust, then gets out of the way: one session per slot, a reason for each pick, a stamp when you go.')}</p>
    <h2 class="h-small">${t('Privacy')}</h2>
    <p>${t('<b>Bring your own AI, keep your own data.</b> Kkuk’s guardrails:')}</p>
    <ul>
      <li>${t('<b>Badge test.</b> Your AI knows more about you than belongs on a badge. Kkuk checks your card on your phone for contact details, confidential work and personal sensitive details, and asks before you share. It never blocks you.')}</li>
      <li>${t('<b>Receipts.</b> Every prompt and link shows exactly what leaves your device, and what doesn’t.')}</li>
      <li>${t('<b>Consent travels with the card.</b> Your plan is off by default (where you’ll be is personal). You choose whether people may ask their AI about you, and when your card expires. Kept cards fade when their owners said so.')}</li>
      <li>${t('<b>Third parties are protected in prompts.</b> When you ask your AI about someone, it is told not to look them up online or save them to memory.')}</li>
    </ul>
    <ul>
      <li>${t('No account, no cookies, no analytics, no ads.')}</li>
      <li>${t('Kkuk never calls an AI. Your interests are only sent anywhere if you paste the prompt into your own AI.')}</li>
      <li>${t('Your plan and stamps live in this browser’s storage. Shared links carry only session numbers and an optional name.')}</li>
      <li>${t('The only network requests are for the app itself, its translations and the public CHI programme feed.')}</li>
    </ul>
    <h2 class="h-small" id="left">${t('What left this phone')}</h2>
    <p class="fine">${t('Every prompt you copied and every link you shared, recorded only here so you can see it. Nothing else has left.')}</p>
    ${
      (app.state.ledger || []).length
        ? `<ol class="ledger">${app.state.ledger
            .map((x) => `<li><span class="num">${new Date(x.at).toLocaleString(locale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span> ${esc(t(x.what, { name: x.name || '' }))} <b>${arw()} ${esc(t(x.to))}</b></li>`)
            .join('')}</ol><p><button type="button" class="link" data-act="clear-ledger">${t('Clear this list')}</button></p>`
        : `<p class="guard ok">${t('Nothing yet. Kkuk has sent nothing anywhere.')}</p>`
    }
    <p><button type="button" class="btn" data-act="forget">${t('Forget everything on this device')}</button></p>
    <h2 class="h-small">${t('Programme data')}</h2>
    <p>${t('Programme data © ACM {conf}, licensed under {licence}, from the {feed}. Kkuk for CHI is non-commercial.', { conf: esc(c.short), licence: '<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener">CC BY-NC-SA 4.0</a>', feed: `<a href="https://chidigitalexperience.org/programme-data/" rel="noopener">${t('CHI Digital Experience feed')}</a>` })}</p>
    <p class="num fine">${t('Edition')} <b>${esc(app.programme.edition)}</b> · ${t('revision {n}', { n: app.programme.revision })}${
      live ? ` · ${t('live feed checked {time} (rev {n})', { time: new Date(live.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }), n: live.revision })}` : ''
    }</p>
    <p class="fine">${t('During the conference Kkuk checks the official feed every minute and tells you if a session in your plan changes room or time.')}</p>
    <label class="sel">${t('Programme')} <select id="edition">${Object.keys(EDITIONS)
      .filter((e) => e !== 'chi2027')
      .map((e) => `<option value="${e}" ${e === app.edition ? 'selected' : ''}>${e === 'sandbox' ? t('Sandbox (test data)') : e.toUpperCase().replace('CHI', 'CHI ')}</option>`)
      .join('')}</select></label>
    <h2 class="h-small">${t('Open source')}</h2>
    <p>${t('Code under the MIT licence:')} <a href="https://github.com/tbtt565/kkuk-chi" rel="noopener">github.com/tbtt565/kkuk-chi</a>.</p>
  </section>
  ${footer()}`;
}

// ---------- language picker and the static page around main ----------
function chrome() {
  const tabs = { home: 'Today', browse: 'Browse', ai: 'Your AI', plan: 'Plan', people: 'People' };
  for (const a of document.querySelectorAll('.tabbar a')) {
    const sp = a.querySelector('span');
    if (sp && tabs[a.dataset.tab]) sp.textContent = t(tabs[a.dataset.tab]);
  }
  const set = (sel, text) => {
    const n = $(sel);
    if (n) n.textContent = text;
  };
  set('.skip', t('Skip to content'));
  set('#lang-cur', langName());
  set('#lang-title', t('Language'));
  set('#lang-note', t('Screens and your AI’s answers switch to this language. Cards stay in English.'));
  set('.loading', t('Loading the CHI programme…'));
  $('.tabbar')?.setAttribute('aria-label', t('Main'));
  $('.lang-x')?.setAttribute('aria-label', t('Close'));
  $('#lang-btn')?.setAttribute('aria-label', `${t('Language')}: ${langName()}`);
  const list = $('#lang-list');
  if (list)
    list.innerHTML = UI_LANGS.map(
      ([c, n]) => `<li><button type="button" data-lang="${c}" lang="${c}" dir="${c === 'ar' || c === 'he' ? 'rtl' : 'ltr'}" aria-current="${c === uiLang()}">${esc(n)}</button></li>`,
    ).join('');
}

async function pickLang(c) {
  await setLang(c);
  if (app.state) {
    app.state.prefs.lang = langName(c);
    persist();
  }
  chrome();
  if (!app.programme) return;
  render.keepScroll = true;
  render.focus = false;
  await render();
  toast(t('Screens and your AI now use {lang}.', { lang: langName(c) }));
}

document.addEventListener('click', (e) => {
  const dlg = $('#lang-dlg');
  if (!dlg) return;
  if (e.target.closest('#lang-btn')) {
    chrome();
    dlg.showModal();
    dlg.querySelector('[aria-current="true"]')?.focus();
  } else if (e.target.closest('#lang-dlg [data-close]') || e.target === dlg) dlg.close();
  else {
    const b = e.target.closest('#lang-list [data-lang]');
    if (b) {
      dlg.close();
      pickLang(b.dataset.lang).then(() => $('#lang-btn')?.focus());
    }
  }
});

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
  else if (tab === 'how') html = viewHow();
  else html = viewHome();
  if (app.state.demo)
    html = `<div class="demo-bar" role="note"><span>${t('You’re looking at an example attendee.')}</span><button type="button" class="btn" data-act="demo-off">${t('Leave example')}</button></div>` + html;
  main.innerHTML = html;
  if (tab === 'privacy') requestAnimationFrame(() => $('#left')?.scrollIntoView());
  for (const a of document.querySelectorAll('.tabbar a')) {
    const map = { s: '', p: 'people', c: 'people', me: 'people', about: 'home', privacy: 'home', how: 'home' };
    const on = a.dataset.tab === (tab in map ? map[tab] : tab);
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const titles = { browse: 'Browse', ai: 'Your AI', plan: 'My plan', about: 'About', s: 'Session', p: 'Shared plan', c: 'Card', me: 'My card', people: 'People', how: 'How it works' };
  document.title = `${titles[tab] ? t(titles[tab]) + ' · ' : ''}${t('Kkuk for {conf}', { conf: app.programme.conf.short })}`;
  chrome();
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
    b.setAttribute('aria-label', `${on ? t('Remove from my plan') : t('Add to my plan')}: ${s.n}`);
    b.querySelector('.kkuk-txt').textContent = on ? t('In plan') : t('Kkuk');
    b.closest('.srow')?.classList.toggle('is-picked', on);
    if (on) {
      b.classList.remove('pressed');
      void b.offsetWidth;
      b.classList.add('pressed');
    }
  }
  const clash = on && pickedIds().some((o) => o !== id && overlaps(app.byId.get(o), s));
  toast(on ? (clash ? t('Kkuk! Heads up: it overlaps another session in your plan.') : t('Kkuk! Added to your plan.')) : t('Removed from your plan.'));
  if (['plan', undefined].includes(parseHash().parts[0])) {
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
  if (act === 'home-day') {
    app.homeDay = el.dataset.day;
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
    toast(app.state.stamps[id] ? t('꾹! Stamped. You were here.') : t('Stamp removed.'));
    render.keepScroll = true;
    render.focus = false;
    render();
  } else if (act === 'ics-one') {
    e.preventDefault();
    download(`chi-session-${id}.ics`, buildIcs(app.programme, [id], { [id]: app.state.picks[id]?.why }), 'text/calendar');
  } else if (act === 'ics-all') {
    const notes = Object.fromEntries(pickedIds().map((x) => [x, app.state.picks[x]?.why]));
    download(`my-${app.programme.edition}-plan.ics`, buildIcs(app.programme, pickedIds(), notes), 'text/calendar');
    toast(t('Calendar file ready. Open it to add your sessions.'));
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
        await navigator.share({ title: t('My CHI plan'), text: name ? t('{name}’s plan for {conf}', { name, conf: app.programme.conf.short }) : t('My plan for {conf}', { conf: app.programme.conf.short }), url });
        return;
      } catch {
        /* cancelled: fall back to copy */
      }
    }
    logLeft('Your card and plan, as a link', 'Share');
    toast((await copy(url)) ? t('Link copied.') : url);
  } else if (act === 'share-card') {
    const url = myCardUrl();
    logLeft(shareOpts().plan ? 'Your card and plan, as a link' : 'Your card, as a link', 'Share');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: t('My Kkuk card'), text: t('My card for {conf}', { conf: app.programme.conf.short }), url });
        return;
      } catch {
        /* cancelled */
      }
    }
    toast((await copy(url)) ? t('Card link copied.') : url);
  } else if (act === 'copy-intro') {
    logLeft('Intro prompt', 'Clipboard');
    toast((await copy(promptFor('intro'))) ? t('Intro prompt copied. Paste it into your AI.') : t('Open “See the intro prompt” and copy it.'));
  } else if (act === 'read-intro') {
    const prof = parseProfile($('#intro-reply').value);
    if (!prof) {
      $('#intro-out').innerHTML = `<p class="warn-box">${t('I couldn’t read a card in that answer. Paste the whole reply, including the part in curly brackets.')}</p>`;
      return;
    }
    if (!prof.name && app.state.prefs.name) prof.name = app.state.prefs.name;
    app.state.prefs.profile = prof;
    persist();
    refreshScores();
    $('#intro-out').innerHTML = cardHtml(prof, { mine: true, compact: true }) + badgeBox(prof) + `<p class="fine center">${t('Saved on this phone.')} <a href="#/me">${t('Edit or share your card →')}</a> ${t('Next: shape your week below.')}</p>`;
    toast(badgeTest(prof).length ? t('Card ready. Have a look at the badge test.') : t('꾹! Your card is ready.'));
    $('#intro-out .guard').scrollIntoView({ block: 'nearest' });
  } else if (act === 'meet') {
    const k = el.dataset.key;
    const who = k === 'pending' ? app.pendingCard : app.state.people[k];
    if (!who || who.allowAi === false) return;
    logLeft(who.profile.name ? 'Prompt about {name}' : 'Prompt about a card you received', 'Clipboard', who.profile.name);
    toast((await copy(meetFor(who.profile, who.ids))) ? t('Copied. Paste it into your AI.') : t('Copy failed. Try again.'));
  } else if (act === 'recap') {
    logLeft('Recap prompt', 'Clipboard');
    toast((await copy(recapText())) ? t('Recap prompt copied. Paste it into your AI.') : t('Copy failed.'));
  } else if (act === 'open-ai') {
    const ai = AIS[el.dataset.ai];
    const text = promptFor(el.dataset.which);
    if (!ai || !text) return toast(t('Make the prompt first.'));
    // Long prompts (the schedule) don't fit in a link: open the AI and paste.
    const url = ai.q && text.length < 6000 ? ai.q(text) : ai.base;
    window.open(url, '_blank', 'noopener'); // open first: browsers only allow it right after the tap
    const names = { intro: 'Intro prompt', schedule: 'Schedule prompt', recap: 'Recap prompt' };
    const w = el.dataset.which;
    const who = w.startsWith('meet:') ? (w === 'meet:pending' ? app.pendingCard : app.state.people[w.slice(5)]) : null;
    logLeft(names[w] || (who?.profile.name ? 'Prompt about {name}' : 'Prompt about someone you met'), ai.label, names[w] ? '' : who?.profile.name);
    const ok = await copy(text);
    toast(url === ai.base ? (ok ? t('Copied. Paste it into {ai}.', { ai: ai.label }) : t('Open {ai} and paste the prompt.', { ai: ai.label })) : t('Opening {ai} with your prompt. It’s copied too.', { ai: ai.label }));
  } else if (act === 'keep-card') {
    const card = app.pendingCard;
    if (!card) return;
    app.state.people[cardKey(card.profile)] = { profile: card.profile, ids: card.ids, allowAi: card.allowAi, expires: card.expires, at: Date.now() };
    persist();
    toast(card.profile.name ? t('Kkuk! {name} is in your people.', { name: card.profile.name }) : t('Kkuk! Their card is in your people.'));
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
    toast(tn(ids.length, 'Kkuk! {n} session added.', 'Kkuk! {n} sessions added.'));
    render.keepScroll = true;
    render();
  } else if (act === 'copy-prompt') {
    logLeft('Schedule prompt', 'Clipboard');
    toast((await copy(app.lastPrompt || '')) ? t('Prompt copied. Paste it into your AI.') : t('Select the text below and copy it.'));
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
    toast(tn(r.picks.length, 'Kkuk! {n} session in your plan.', 'Kkuk! {n} sessions in your plan.'));
    location.hash = '#/plan';
  } else if (act === 'clear') {
    if (confirm(t('Remove every session and stamp from your plan on this device?'))) {
      app.state.picks = {};
      app.state.stamps = {};
      app.state.aiNote = '';
      persist();
      render();
    }
  } else if (act === 'forget') {
    if (confirm(t('Delete your plan, stamps and interests from this device?'))) {
      store.forget(app.edition);
      app.state = store.load(app.edition);
      refreshScores();
      persist();
      toast(t('Done. Nothing of yours is left on this device.'));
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
    toast(t('Card saved.'));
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
    pickLang(codeFor(e.target.value) || 'en');
  } else if (e.target.name === 'comfort') {
    const on = new Set(app.state.prefs.comfort || []);
    if (e.target.checked) on.add(e.target.value);
    else on.delete(e.target.value);
    app.state.prefs.comfort = Object.keys(COMFORT).filter((k) => on.has(k));
    persist();
    for (const i of document.querySelectorAll(`input[name=comfort][value="${e.target.value}"]`)) i.checked = e.target.checked;
    toast(e.target.checked ? t('Got it: “{label}”. Your prompts will adapt.', { label: t(COMFORT[e.target.value].label) }) : t('Removed.'));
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
  await setLang(initialLang(), { remember: false });
  chrome();
  const want = new URL(location.href).searchParams.get('edition');
  app.edition = EDITIONS[want] ? want : DEFAULT_EDITION;
  try {
    app.state = store.load(app.edition);
    // Cards fade when their owners said so.
    for (const [k, x] of Object.entries(app.state.people || {})) if (x.expires && Date.now() > x.expires * 86400000) delete app.state.people[k];
    setProgramme(await loadProgramme(app.edition));
  } catch (err) {
    main.innerHTML = `<section class="card"><h1>${t('Can’t load the programme')}</h1><p>${esc(err.message)}</p><p>${t('Check your connection and reload.')}</p></section>`;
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
      if (changes.length) toast(`${t('Programme updated:')} ${changes.map((c) => `${c.name} (${c.kind === 'room' ? t('new room: {room}', { room: c.room }) : c.kind === 'time' ? t('new time') : t('removed')})`).join('; ')}`);
      render.keepScroll = true;
      render.focus = false;
      render();
    },
    (info) => (app.live = info),
  );
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
start();
