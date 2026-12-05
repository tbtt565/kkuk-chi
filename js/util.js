import { locale } from './i18n.js';

// Small helpers: escaping and conference-local time.
// All programme times are epoch ms; we show them in the conference's own time zone
// (conf.tzOffset minutes east of UTC), whatever time zone the phone is set to.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

export function local(ms, tzOffset) {
  return new Date(ms + tzOffset * 60000); // read with getUTC* only
}
export function dayKey(ms, tz) {
  const d = local(ms, tz);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export function hm(ms, tz) {
  const d = local(ms, tz);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
// Day names follow the language you picked.
const fmt = new Map();
function dayFmt(opts) {
  const k = locale() + JSON.stringify(opts);
  if (!fmt.has(k)) fmt.set(k, new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', ...opts }));
  return fmt.get(k);
}
const keyDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};
export function dayLabel(key, long = false) {
  return dayFmt({ weekday: long ? 'long' : 'short', day: 'numeric', month: 'short' }).format(keyDate(key));
}
export const dowShort = (key) => dayFmt({ weekday: 'short' }).format(keyDate(key));
export const dayNum = (key) => dayFmt({ day: 'numeric' }).format(keyDate(key));
export function dow(key) {
  const [y, m, d] = key.split('-').map(Number);
  return DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
export function overlaps(a, b) {
  return a.s < b.e && b.s < a.e;
}
export function plural(n, one, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`;
}
export function shortAuthors(list, max = 3) {
  if (!list || !list.length) return '';
  if (list.length <= max) return list.join(', ');
  return `${list.slice(0, max).join(', ')} +${list.length - max}`;
}
