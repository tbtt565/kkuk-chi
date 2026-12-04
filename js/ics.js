// Calendar file (.ics) for picked sessions. Times are written in UTC, so every
// calendar app places them correctly whatever the phone's time zone.

const pad = (n) => String(n).padStart(2, '0');
function utc(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}
function text(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/[,;]/g, (m) => '\\' + m);
}
// Lines longer than 75 octets must be folded (RFC 5545 3.1).
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const l = new TextEncoder().encode(ch).length;
    if (len + l > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      len = 0;
    }
    cur += ch;
    len += l;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(programme, sessionIds, notes = {}, now = Date.now()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kkuk for CHI//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${text(programme.conf.short + ' · my plan')}`];
  const byId = new Map(programme.sessions.map((s) => [s.id, s]));
  for (const id of sessionIds) {
    const s = byId.get(Number(id));
    if (!s) continue;
    const talks = s.c.map((cid) => programme.contents[cid]?.ti).filter(Boolean);
    const desc = [notes[id] ? `Why: ${notes[id]}` : '', ...talks.map((t) => `• ${t}`), '', `Programme data © ACM ${programme.conf.short}, CC BY-NC-SA 4.0`]
      .filter((x, i, a) => x || i === a.length - 2)
      .join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${s.id}-${programme.edition}@kkuk-chi`,
      `DTSTAMP:${utc(now)}`,
      `DTSTART:${utc(s.s)}`,
      `DTEND:${utc(s.e)}`,
      `SUMMARY:${text(s.n)}`,
      `LOCATION:${text(programme.rooms[s.r] || '')}`,
      `DESCRIPTION:${text(desc)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
