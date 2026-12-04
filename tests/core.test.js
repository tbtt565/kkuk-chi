import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeIds, decodeIds } from '../js/share.js';
import { parseReply, shortlist, buildPrompt } from '../js/ai.js';
import { buildIndex, score, tokens } from '../js/search.js';
import { buildIcs } from '../js/ics.js';
import { parseProfile, encodeCard, decodeCard, inCommon, meetPrompt, cardKey } from '../js/card.js';
import { slimProgramme } from '../js/slim.js';
import { diffPicked } from '../js/data.js';
import { dayKey, hm } from '../js/util.js';

const P = JSON.parse(readFileSync(new URL('../data/chi2026.json', import.meta.url)));
const SANDBOX = JSON.parse(readFileSync(new URL('../data/sandbox.json', import.meta.url)));

test('ids survive the share link', () => {
  const ids = [225011, 214933, 225153, 214933];
  assert.deepEqual(decodeIds(encodeIds(ids)), [214933, 225011, 225153]);
  assert.deepEqual(decodeIds('!!..##'), []);
});

test('AI reply: JSON in a code block, with chatter, smart quotes and trailing commas', () => {
  const [a, b] = P.sessions.filter((s) => s.c.length);
  const text = `Sure!\n\`\`\`json\n{“picks”:[{“id”:${a.id},“why”:“Great fit”,},{"id":${b.id},"why":"Wildcard!","wildcard":true},{"id":999999999,"why":"made up"}],"note":"Rest on Wednesday",}\n\`\`\`\nEnjoy!`;
  const r = parseReply(text, P);
  assert.deepEqual(r.picks.map((p) => p.id), [a.id, b.id]);
  assert.equal(r.picks[1].wildcard, true);
  assert.deepEqual(r.unknown, [999999999]);
  assert.equal(r.note, 'Rest on Wednesday');
});

test('AI reply: plain list fallback when there is no JSON', () => {
  const s = P.sessions.find((x) => x.c.length);
  const r = parseReply(`1. ${s.id} — because you love agents\n2. nothing here`, P);
  assert.equal(r.picks.length, 1);
  assert.match(r.picks[0].why, /agents/);
});

test('shortlist respects days and finds relevant sessions', () => {
  const idx = buildIndex(P);
  const scores = score(idx, 'dark patterns persuasion consumer shopping');
  const day = dayKey(P.sessions[0].s, P.conf.tzOffset);
  const list = shortlist(P, scores, { days: [day] });
  assert.ok(list.length > 0);
  assert.ok(list.every((s) => dayKey(s.s, P.conf.tzOffset) === day));
  const all = shortlist(P, scores, {});
  assert.ok(all.length <= 90);
  const prompt = buildPrompt(P, all, { interests: 'dark patterns', pace: 'light' });
  assert.match(prompt, /at most 2 sessions per day/);
  assert.match(prompt, new RegExp(String(all[0].id)));
});

test('tokens stem plurals', () => {
  assert.deepEqual(tokens('Agents designing'), ['agent', 'design']);
});

test('conference-local time is used, not the phone time zone', () => {
  const s = P.sessions.find((x) => x.n === 'Opening Plenary & Keynote');
  assert.equal(hm(s.s, P.conf.tzOffset), '10:30');
});

test('ics has UTC times and folded lines', () => {
  const s = P.sessions.find((x) => x.c.length > 3);
  const ics = buildIcs(P, [s.id], { [s.id]: 'why, with; punctuation' });
  assert.match(ics, /DTSTART:\d{8}T\d{6}Z/);
  assert.ok(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.ok(ics.includes('why\\, with\\; punctuation'));
});

test('card from an AI answer, through a link and back', () => {
  const prof = parseProfile('Here:\n```json\n{"name":"Jin","tagline":"Psych × data","tags":["dark patterns","LLM agents"],"askMeAbout":"shopper sims","lookingFor":"ethicists","interests":"long text"}\n```');
  assert.equal(prof.name, 'Jin');
  const link = encodeCard('chi2026', prof, [214933, 225011]);
  assert.match(link, /^[A-Za-z0-9_-]+$/);
  const back = decodeCard(link);
  assert.equal(back.profile.tagline, 'Psych × data');
  assert.equal(back.profile.interests, ''); // long interests stay private
  assert.deepEqual(back.ids, [214933, 225011]);
  assert.equal(decodeCard('not-a-card'), null);
  assert.equal(cardKey(prof), cardKey({ ...prof }));
});

test('in common + the AI handshake prompt', () => {
  const me = { tags: ['dark patterns', 'LLM agents'] };
  const them = { name: 'Alex', tags: ['Dark Patterns', 'e-commerce'] };
  const c = inCommon(me, them, [1, 2, 3], [3, 4]);
  assert.deepEqual(c.tags, ['Dark Patterns']);
  assert.deepEqual(c.sessions, [3]);
  const pr = meetPrompt(P.conf, me, them, { together: ['Session A'] });
  assert.match(pr, /THEIR CARD\nName: Alex/);
  assert.match(pr, /\n\nSESSIONS WE WILL BOTH BE AT\n- Session A/);
});

test('sandbox feed (nulls, long author lists, odd scripts) slims and indexes', () => {
  assert.ok(SANDBOX.sessions.length > 400);
  const idx = buildIndex(SANDBOX);
  assert.ok(idx.docs.size === SANDBOX.sessions.length);
  const r = slimProgramme({ conference: null, sessions: [{ id: 1, name: null, timeSlotId: 9, contentIds: null }], timeSlots: [{ id: 9, startDate: 1, endDate: 2 }] });
  assert.equal(r.programme.sessions[0].n, 'Untitled session');
});

test('live update tells you when your session moved', () => {
  const s = P.sessions[3];
  const moved = structuredClone(P);
  moved.sessions[3].r = Object.keys(P.rooms).map(Number).find((r) => r !== s.r);
  const ch = diffPicked(P, moved, [s.id]);
  assert.equal(ch[0].kind, 'room');
});

import { badgeTest, scanText, expiryDay } from '../js/guard.js';
import { profilePrompt } from '../js/card.js';

test('badge test flags contact details and confidential work, asks about sensitive topics', () => {
  const f = badgeTest({ name: 'Jin', tagline: 'Reach me at jin@example.com or +82 10-1234-5678', tags: ['ADHD', 'dark patterns'], ask: 'my unpublished results', seek: '' });
  const kinds = f.map((x) => x.kind);
  assert.ok(kinds.includes('contact'));
  assert.ok(kinds.includes('confidential'));
  assert.ok(f.find((x) => x.kind === 'health').level === 'check');
  assert.equal(badgeTest({ name: 'Jin', tagline: 'Psych × data', tags: ['dark patterns'], ask: 'shopper simulations', seek: 'ethicists' }).length, 0);
  assert.equal(scanText('CHI 2026 had 2782 talks').length, 0); // years and counts are not phone numbers
});

test('consent and expiry travel with the card; prompts carry the privacy rules', () => {
  const link = encodeCard('chi2026', { name: 'A' }, [1], { allowAi: false, expires: 21000 });
  const c = decodeCard(link);
  assert.equal(c.allowAi, false);
  assert.equal(c.expires, 21000);
  assert.equal(decodeCard(encodeCard('chi2026', { name: 'A' })).allowAi, true);
  assert.ok(expiryDay(P.conf, 'week') > expiryDay(P.conf, 'never'));
  assert.match(profilePrompt(P.conf), /name badge/);
  assert.match(meetPrompt(P.conf, {}, { name: 'B' }), /Do not save anything about them to your memory/);
});

import { comfortRules } from '../js/comfort.js';

test('your AI speaks your language; cards stay readable and show shared languages', () => {
  const meet = comfortRules(['smalltalk'], 'meet', '한국어').join('\n');
  assert.match(meet, /analysis in 한국어/);
  assert.match(meet, /opener in English/);
  assert.match(comfortRules([], 'card', '한국어').join(''), /card itself in English/);
  assert.equal(comfortRules([], 'plan', 'English').length, 0);
  const me = { tags: [], langs: ['English', '한국어'] };
  const them = { tags: [], langs: ['english', '한국어', 'Deutsch'] };
  assert.deepEqual(inCommon(me, them, [], []).langs, ['한국어']); // English alone isn't news at CHI
  const back = decodeCard(encodeCard('chi2026', { name: 'Mina', langs: ['English', '한국어'] }));
  assert.deepEqual(back.profile.langs, ['English', '한국어']);
  assert.deepEqual(parseProfile('{"tagline":"x","languages":["English","日本語"]}').langs, ['English', '日本語']);
});

test('bubble meter: close, stretch and outside, and nothing without interests', async () => {
  const { bubble, hiSummary } = await import('../js/insight.js');
  const scores = new Map([[1, 9], [2, 3], [3, 8]]);
  const picks = [{ id: 1 }, { id: 2 }, { id: 3, wildcard: true }, { id: 4 }];
  assert.deepEqual(bubble(picks, scores, 5), { close: 1, stretch: 1, outside: 2, total: 4 });
  assert.equal(bubble(picks, new Map(), 5), null);
  assert.equal(bubble([], scores, 5), null);

  assert.equal(hiSummary({ a: { hi: { before: 2 } }, b: {} }), null); // a guess alone is not a result
  assert.deepEqual(hiSummary({ a: { hi: { before: 2, after: 4 } }, b: { hi: { before: 3, after: 3 } }, c: { hi: { before: 4, after: 3 } } }), { n: 3, better: 1, worse: 1, same: 1, guess: 3, went: 3.3 });
});
