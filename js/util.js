// Small helpers: escaping and conference-local time.
// All programme times are epoch ms; we show them in the conference's own time zone
// (conf.tzOffset minutes east of UTC), whatever time zone the phone is set to.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function dayLabel(key, long = false) {
  const [y, m, d] = key.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${long ? DOW_LONG[w] : DOW[w]} ${d} ${MON[m - 1]}`;
}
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
