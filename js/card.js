// Your attendee card: written by YOUR AI, about you, in your voice.
// Kkuk can't (and won't) run a personal AI on a server. The AI you already use knows you;
// Kkuk turns what it says into a card you show, share and swap, like a business card.
//
// A card travels inside a link: #/c/<base64url JSON>. No server ever stores it.

import { encodeIds, decodeIds } from './share.js';
import { CARD_RULES, THIRD_PARTY_RULES } from './guard.js';

export const LIMITS = { name: 30, tagline: 90, tag: 28, tags: 5, ask: 90, seek: 90, interests: 1200 };

const s = (x, n) =>
  String(x ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);

export function cleanProfile(p = {}) {
  const tags = (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(/[,#]/))
    .map((t) => s(t, LIMITS.tag).replace(/^#/, ''))
    .filter(Boolean)
    .slice(0, LIMITS.tags);
  return {
    name: s(p.name, LIMITS.name),
    tagline: s(p.tagline, LIMITS.tagline),
    tags,
    ask: s(p.ask ?? p.askMeAbout, LIMITS.ask),
    seek: s(p.seek ?? p.lookingFor, LIMITS.seek),
    langs: (Array.isArray(p.langs ?? p.languages) ? p.langs ?? p.languages : String(p.langs ?? p.languages ?? '').split(','))
      .map((t) => s(t, 20))
      .filter(Boolean)
      .slice(0, 4),
    interests: s(p.interests, LIMITS.interests),
  };
}

export function profilePrompt(conf, comfort = []) {
  return [
    `I'm going to ${conf.name} (${conf.short}) in ${conf.location}.`,
    '',
    'You know me from our conversations. Write my attendee card: how I would like other researchers there to see me.',
    "Use what you already know about me. If you don't know much, keep it short and honest. Never invent publications, titles or achievements.",
    'Write it in my voice, in English, warm and specific rather than generic.',
    '',
    ...CARD_RULES,
    ...(comfort.length ? ['', ...comfort] : []),
    '',
    'REPLY WITH ONLY THIS JSON, in one code block:',
    '{',
    '  "name": "what I like to be called (first name or nickname; empty if you don\'t know)",',
    '  "tagline": "one line about me, max 80 characters",',
    '  "tags": ["3 to 5 short interest tags"],',
    '  "askMeAbout": "a conversation starter, max 80 characters",',
    '  "lookingFor": "who I would love to meet at CHI, max 80 characters",',
    '  "languages": ["languages I can chat in, each written in that language, e.g. English, 한국어"],',
    '  "interests": "3 to 5 sentences on my research interests and what I want from this conference, for finding sessions"',
    '}',
  ].join('\n');
}

/** Read the AI's card answer (JSON, with forgiving fallbacks). Returns a clean profile or null. */
export function parseProfile(text) {
  const t = String(text || '');
  const cands = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
  if (t.includes('{')) cands.push(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
  for (const c of cands) {
    try {
      const v = JSON.parse(c.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1'));
      const p = cleanProfile(v.profile || v.card || v);
      if (p.tagline || p.tags.length || p.interests) return p;
    } catch {
      /* next */
    }
  }
  return null;
}

// --- link encoding (UTF-8 safe base64url) ---
function b64url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(text) {
  const b = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/**
 * Card payload. Your interests text never goes into a link (it is long and only matters to you).
 * Consent travels with the card: allowAi (may people ask their AI about me) and an expiry day.
 */
export function encodeCard(edition, profile, ids = [], { allowAi = true, expires = 0 } = {}) {
  const p = cleanProfile(profile);
  const o = { v: 1, e: edition, n: p.name, l: p.tagline, g: p.tags, a: p.ask, k: p.seek, z: p.langs, i: encodeIds(ids), q: allowAi ? '' : 0, x: expires || '' };
  for (const k of Object.keys(o)) if (o[k] === '' || (Array.isArray(o[k]) && !o[k].length)) delete o[k];
  return b64url(JSON.stringify(o));
}

export function decodeCard(text) {
  try {
    const o = JSON.parse(unb64url(String(text || '')));
    if (!o || o.v !== 1) return null;
    return {
      edition: String(o.e || ''),
      profile: cleanProfile({ name: o.n, tagline: o.l, tags: o.g, ask: o.a, seek: o.k, langs: o.z }),
      ids: decodeIds(o.i || ''),
      allowAi: o.q !== 0,
      expires: Number.isInteger(o.x) && o.x > 0 ? o.x : 0, // day number; 0 = no expiry
    };
  } catch {
    return null;
  }
}

/** Stable key for a collected card (same person sharing again replaces the old copy). */
export function cardKey(profile) {
  const raw = `${profile.name}|${profile.tagline}`.toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) h = Math.imul(h ^ raw.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** What two people share: tags (loosely), and sessions both plan to attend. */
export function inCommon(mine, theirs, myIds, theirIds) {
  const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (t) => new Set(norm(t).split(' ').filter((w) => w.length > 3));
  const tags = [];
  for (const a of theirs.tags || []) {
    const wa = words(a);
    if ((mine.tags || []).some((b) => norm(a) === norm(b) || [...words(b)].some((w) => wa.has(w)))) tags.push(a);
  }
  const mySet = new Set(myIds.map(Number));
  const sessions = theirIds.map(Number).filter((id) => mySet.has(id));
  // Shared languages beyond English: a quiet way to find people who speak yours.
  const low = (l) => l.toLowerCase().trim();
  const myL = new Set((mine.langs || []).map(low));
  const langs = (theirs.langs || []).filter((l) => myL.has(low(l)) && !/^english$/i.test(l.trim()));
  return { tags, sessions, langs };
}

// --- The kick: your AIs meet before you do. ---
// Two cards, each written by its owner's own AI. Your AI (which knows you) reads theirs
// and tells you why you two should talk and how to open. No server ever matches anyone.
export function meetPrompt(conf, mine, theirs, { together = [], theirsOnly = [], comfort = [] } = {}) {
  const card = (p) =>
    [p.name && `Name: ${p.name}`, p.tagline && `Tagline: ${p.tagline}`, p.tags?.length && `Interests: ${p.tags.join(', ')}`, p.ask && `Ask me about: ${p.ask}`, p.seek && `Wants to meet: ${p.seek}`, p.langs?.length && `Happy to chat in: ${p.langs.join(', ')}`]
      .filter(Boolean)
      .join('\n');
  return [
    `I'm at ${conf.name} (${conf.short}). I just swapped cards with another attendee. Their card was written by their own AI.`,
    '',
    'THEIR CARD',
    card(theirs) || '(only a name)',
    together.length ? `\nSESSIONS WE WILL BOTH BE AT\n${together.map((t) => `- ${t}`).join('\n')}` : null,
    theirsOnly.length ? `\nOTHER SESSIONS THEY PLAN TO ATTEND\n${theirsOnly.map((t) => `- ${t}`).join('\n')}` : null,
    '',
    'MY CARD',
    card(mine) || '(I have no card yet. Use what you know about me.)',
    '',
    ...THIRD_PARTY_RULES,
    '',
    'You know me from our conversations. Using that, and only what is written above about them:',
    '1. In 2 sentences: where could our work or interests genuinely connect? Be specific, not flattering.',
    '2. Three openers I could actually say to them in the coffee line, in my voice.',
    '3. One thing I could offer them, and one thing I could ask them for.',
    '4. Where and when to catch them (use the sessions above if any).',
    ...comfort,
    'Keep it short. Do not invent facts about them.',
  ]
    .filter((x) => x !== null)
    .join('\n');
}

// After the conference: your stamps become a story, told by the AI that knows you.
export function recapPrompt(conf, mine, stamped, comfort = []) {
  return [
    `I just got back from ${conf.name} (${conf.short}, ${conf.location}).`,
    mine?.tagline ? `About me: ${mine.tagline}${mine.tags?.length ? ` (${mine.tags.join(', ')})` : ''}` : 'You know me from our conversations.',
    '',
    'SESSIONS I ACTUALLY WENT TO',
    ...stamped.map((t) => `- ${t}`),
    '',
    'Using what you know about me:',
    '1. Write my CHI recap in my voice: 5 short lines I could post, no hashtags spam.',
    '2. Three threads from these sessions worth following up for my own work, with one concrete next step each.',
    '3. One question I should have asked but did not.',
    ...comfort,
  ].join('\n');
}
