// Privacy guardrails. Bring your own AI, keep your own data.
//
// Your AI knows a lot about you, more than belongs on a conference badge. Everything here
// runs on the phone and only ADVISES: it points at what might be too personal and lets you
// decide. Research topics such as "mental health" or "LGBTQ+ HCI" are legitimate interests,
// so we ask "about your research, or about you?" instead of blocking.

const RULES = [
  // contact and identifiers: never needed on a card (QR swaps already connect you)
  { kind: 'contact', level: 'high', label: 'an email address', re: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  { kind: 'contact', level: 'high', label: 'a phone number', re: /(?:\+?\d[\d\s().-]{7,}\d)/g },
  { kind: 'id', level: 'high', label: 'an ID-like number', re: /\b\d{6}-\d{7}\b|\b(?:\d{4}[ -]?){3}\d{4}\b/g },
  { kind: 'location', level: 'high', label: 'a street address', re: /\b\d{1,5}\s+\w+(?:\s\w+)?\s(?:street|st\.|avenue|ave\.|road|rd\.|lane|blvd|drive)\b|[가-힣]+(?:로|길)\s?\d+/gi },
  { kind: 'location', level: 'check', label: 'where you stay', re: /\b(?:my (?:hotel|airbnb|room)|staying at|i live (?:in|at|on))\b/gi },
  // work you may not be free to share
  { kind: 'confidential', level: 'high', label: 'confidential or unpublished work', re: /\b(?:confidential|under nda|nda\b|unpublished|under review|not yet public|stealth|internal only|patent pending|embargo)/gi },
  // special categories: maybe your research, maybe you
  { kind: 'health', level: 'check', label: 'health', re: /\b(?:diagnos\w*|adhd|autis\w*|depress\w*|anxiety|bipolar|ptsd|cancer|chronic (?:pain|illness)|pregnan\w*|therapy|therapist|medication|disabilit\w*|my (?:illness|condition))\b/gi },
  { kind: 'belief', level: 'check', label: 'religion or politics', re: /\b(?:christian|muslim|islam\w*|jewish|judaism|buddhis\w*|hindu\w*|catholic|church|mosque|synagogue|atheis\w*|democrat\w*|republican|conservative party|labour party|socialis\w*|activist)\b/gi },
  { kind: 'identity', level: 'check', label: 'sexual orientation or gender identity', re: /\b(?:gay|lesbian|queer|bisexual|lgbt\w*\+?|transgender|trans (?:man|woman)|non-?binary|my (?:partner|girlfriend|boyfriend|wife|husband))\b/gi },
  { kind: 'status', level: 'check', label: 'immigration, money or family matters', re: /\b(?:visa (?:status|issue\w*)|undocumented|refugee|asylum|green card|debt|salary|divorc\w*|custody|my (?:kids?|children|son|daughter))\b/gi },
];

const FIELD_NAMES = { name: 'name', tagline: 'tagline', tags: 'tags', ask: '“ask me about”', seek: '“I’d love to meet”' };

/** Findings for a piece of text: [{kind, level, label, match}] */
export function scanText(text) {
  const out = [];
  const t = String(text || '');
  for (const r of RULES) {
    r.re.lastIndex = 0;
    for (const m of t.matchAll(r.re)) {
      if (r.label === 'a phone number' && m[0].replace(/\D/g, '').length < 9) continue; // years, counts
      out.push({ kind: r.kind, level: r.level, label: r.label, match: m[0].trim() });
    }
  }
  return out;
}

/** The badge test: would you put this on a conference name badge? */
export function badgeTest(profile) {
  const findings = [];
  for (const [field, label] of Object.entries(FIELD_NAMES)) {
    const v = profile?.[field];
    const text = Array.isArray(v) ? v.join(', ') : v;
    for (const f of scanText(text)) findings.push({ ...f, field, fieldLabel: label });
  }
  // de-duplicate the same match in the same field
  const seen = new Set();
  return findings.filter((f) => {
    const k = `${f.field}|${f.match.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function adviceFor(f) {
  if (f.level === 'high') return `Your ${f.fieldLabel} contains ${f.label} (“${f.match}”). Cards are public to anyone who scans them. Remove it unless you are sure.`;
  return `Your ${f.fieldLabel} mentions ${f.label} (“${f.match}”). If that is your research topic, keep it. If it is about you personally, think twice: anyone who scans your card will see it.`;
}

// The rules your AI is asked to follow when it writes about you.
export const CARD_RULES = [
  'PRIVACY RULES (this card will be public to anyone who scans it):',
  '- Only write what I would put on a conference name badge.',
  '- No contact details, home or hotel location, ID numbers, or real full name unless I have used it professionally with you.',
  '- No health, religion, politics, sexuality, family, money or immigration details about me personally. Research topics are fine.',
  '- Nothing confidential: no unpublished results, papers under review, or employer-internal projects.',
  '- If you are unsure whether something is OK to share, leave it out.',
];

// Added to any prompt that carries someone else's card.
export const THIRD_PARTY_RULES = [
  'ABOUT THEIR PRIVACY:',
  '- Use only what is written above about them. Do not search the web for them or guess who they are.',
  '- Do not save anything about them to your memory. This is a one-off.',
];

/** Seconds-free day number, used for card expiry (keeps links short). */
export const toDay = (ms) => Math.floor(ms / 86400000);
export const fromDay = (d) => d * 86400000;

export const EXPIRY = {
  week: { label: '1 week after CHI', days: 7 },
  month: { label: '1 month after CHI', days: 30 },
  never: { label: 'No expiry', days: null },
};
export function expiryDay(conf, key) {
  const e = EXPIRY[key] || EXPIRY.week;
  if (e.days == null) return 0;
  return toDay((conf.end || Date.now()) + e.days * 86400000);
}
