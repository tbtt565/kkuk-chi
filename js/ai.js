// "Ask your own AI": the Kkuk way. We never call an AI from our side.
// 1. The phone shortlists sessions that match what you wrote (search.js).
// 2. We write a prompt you copy into the AI you already use (ChatGPT, Claude, Gemini...).
// 3. You paste its answer back; we read the session ids and reasons out of it.
// Your interests stay on your device unless you choose to paste them into your AI.

import { dayKey, hm, dow } from './util.js';

export const PACES = {
  light: { label: 'Light', hint: '2 a day', rule: 'Pick at most 2 sessions per day. I want time for the hallway track and rest.' },
  balanced: { label: 'Balanced', hint: '3–4 a day', rule: 'Pick 3 or 4 sessions per day and leave at least one slot free each day.' },
  packed: { label: 'Packed', hint: 'every slot', rule: 'Fill every time slot with the best session for me.' },
};

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** Pick the sessions to show the AI: the best few per time slot, then the best overall. */
export function shortlist(programme, scores, { days = [], perSlot = 3, max = 90 } = {}) {
  const tz = programme.conf.tzOffset;
  const daySet = new Set(days);
  const bySlot = new Map();
  for (const s of programme.sessions) {
    if (daySet.size && !daySet.has(dayKey(s.s, tz))) continue;
    if (!s.c.length) continue; // breaks, receptions: nothing to choose
    const sc = scores.get(s.id) || 0;
    if (!bySlot.has(s.s)) bySlot.set(s.s, []);
    bySlot.get(s.s).push({ s, sc });
  }
  const chosen = new Map();
  for (const list of bySlot.values()) {
    list.sort((a, b) => b.sc - a.sc);
    for (const x of list.slice(0, perSlot)) if (x.sc > 0) chosen.set(x.s.id, x);
  }
  const all = [...bySlot.values()].flat().sort((a, b) => b.sc - a.sc);
  for (const x of all) {
    if (chosen.size >= max) break;
    if (x.sc > 0) chosen.set(x.s.id, x);
  }
  // Vague interests: still give the AI something to choose from (keynotes, panels, best papers).
  if (chosen.size < 20) {
    for (const x of all) {
      if (chosen.size >= 40) break;
      const name = (programme.types[x.s.t]?.n || '').toLowerCase();
      const hasAward = x.s.c.some((id) => programme.contents[id]?.aw);
      if (/keynote|plenary|panel/.test(name) || hasAward) chosen.set(x.s.id, x);
    }
  }
  return [...chosen.values()].map((x) => x.s).sort((a, b) => a.s - b.s);
}

export function slotLabel(programme, s) {
  const tz = programme.conf.tzOffset;
  return `${dow(dayKey(s.s, tz))} ${hm(s.s, tz)}`;
}

export function buildPrompt(programme, candidates, { interests = '', profile = null, pace = 'balanced', days = [], comfort = [] } = {}) {
  const about = [
    profile?.tagline ? `Me in one line: ${profile.tagline}` : '',
    profile?.tags?.length ? `My interests: ${profile.tags.join(', ')}` : '',
    profile?.seek ? `I want to meet: ${profile.seek}` : '',
    interests.trim(),
  ]
    .filter(Boolean)
    .join('\n');
  const tz = programme.conf.tzOffset;
  const lines = candidates.map((s) => {
    const type = programme.types[s.t]?.n || 'Session';
    const talks = s.c
      .slice(0, 4)
      .map((id) => clip(programme.contents[id]?.ti || '', 90))
      .filter(Boolean);
    const more = s.c.length > 4 ? ` (+${s.c.length - 4} more)` : '';
    return `${s.id} | ${slotLabel(programme, s)}–${hm(s.e, tz)} | ${type}: ${clip(s.n, 80)} | ${talks.join('; ')}${more}`;
  });
  const dayText = days.length ? days.map((d) => dow(d)).join(', ') : 'all days';
  return [
    `You are helping me plan my days at ${programme.conf.name} (${programme.conf.short}, ${programme.conf.location}).`,
    '',
    'ABOUT ME (also use anything else you know about me from our conversations)',
    about || '(I did not say much. Pick a good first-time mix: keynotes, award papers, a panel, a meet-up.)',
    '',
    'RULES',
    `- Days I am there: ${dayText}.`,
    `- ${PACES[pace]?.rule || PACES.balanced.rule}`,
    ...comfort.map((r) => `- ${r}`),
    '- Never pick two sessions in the same time slot (same day and start time).',
    '- Include exactly one "wildcard": a session outside my usual topic that could surprise me. Mark it with "wildcard": true.',
    '- For each pick, write why in plain English, max 20 words, speaking to me ("you").',
    '- Only use ids from the list below.',
    '',
    'REPLY WITH ONLY THIS JSON, in one code block:',
    '{"picks":[{"id":123456,"why":"...","wildcard":false}],"note":"one sentence of advice for my week"}',
    '',
    `CANDIDATE SESSIONS (id | slot | session | talks) — ${candidates.length} shortlisted on my phone out of ${programme.sessions.length}`,
    ...lines,
  ].join('\n');
}

function pickFrom(obj) {
  const id = Number(obj?.id ?? obj?.sessionId ?? obj?.session_id ?? obj?.session);
  const why = String(obj?.why ?? obj?.reason ?? obj?.because ?? '').trim();
  return Number.isInteger(id) && id > 0 ? { id, why: why.slice(0, 200), wildcard: !!obj?.wildcard } : null;
}

function tryJson(text) {
  const fenced = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
  const braces = text.indexOf('{') >= 0 ? [text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)] : [];
  const brackets = text.indexOf('[') >= 0 ? [text.slice(text.indexOf('['), text.lastIndexOf(']') + 1)] : [];
  for (const cand of [...fenced, ...braces, ...brackets]) {
    try {
      // AIs like trailing commas and smart quotes; forgive them.
      const clean = cand.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1');
      const v = JSON.parse(clean);
      const list = Array.isArray(v) ? v : Array.isArray(v?.picks) ? v.picks : Array.isArray(v?.sessions) ? v.sessions : null;
      if (list) return { picks: list.map(pickFrom).filter(Boolean), note: typeof v?.note === 'string' ? v.note.trim() : '' };
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

/** Read the AI's answer. Accepts the JSON we asked for, and falls back to any line with a known id. */
export function parseReply(text, programme) {
  const known = new Set(programme.sessions.map((s) => s.id));
  let res = tryJson(String(text || ''));
  if (!res || !res.picks.length) {
    const picks = [];
    for (const line of String(text || '').split('\n')) {
      const m = line.match(/\b(\d{4,8})\b/);
      if (!m || !known.has(Number(m[1]))) continue;
      const why = line
        .slice(line.indexOf(m[1]) + m[1].length)
        .replace(/^[\s|:\-–—)*.]+/, '')
        .trim();
      picks.push({ id: Number(m[1]), why: why.slice(0, 200), wildcard: /wildcard/i.test(line) });
    }
    res = { picks, note: '' };
  }
  const seen = new Set();
  const picks = [];
  const unknown = [];
  for (const p of res.picks) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    if (known.has(p.id)) picks.push(p);
    else unknown.push(p.id);
  }
  return { picks, note: res.note, unknown };
}
