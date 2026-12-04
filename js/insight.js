// Small, honest numbers about your own conference, computed on your phone. Nothing here is sent anywhere.

/**
 * Bubble meter: how far does your plan reach beyond what you already care about?
 *   close   = among your strongest matches (score at or above the "Matches you" cut)
 *   stretch = related, but not a top match
 *   outside = no overlap with your interests at all, or picked by your AI as the wildcard
 * Returns null when Kkuk doesn't know your interests yet (nothing to measure against).
 */
export function bubble(picks, scores, cut) {
  if (!scores || !scores.size || !picks.length) return null;
  const out = { close: 0, stretch: 0, outside: 0, total: picks.length };
  for (const p of picks) {
    const sc = scores.get(p.id) || 0;
    if (p.wildcard || sc === 0) out.outside++;
    else if (sc >= cut) out.close++;
    else out.stretch++;
  }
  return out;
}

/**
 * Hi check: before you say hi you guess how it will go (1 to 5); afterwards you say how it went.
 * People usually guess too low. This counts your own guesses against what happened.
 */
export function hiSummary(people) {
  const done = Object.values(people || {})
    .map((x) => x.hi)
    .filter((h) => h && h.before && h.after);
  if (!done.length) return null;
  const better = done.filter((h) => h.after > h.before).length;
  const worse = done.filter((h) => h.after < h.before).length;
  const mean = (k) => Math.round((done.reduce((a, h) => a + h[k], 0) / done.length) * 10) / 10;
  return { n: done.length, better, worse, same: done.length - better - worse, guess: mean('before'), went: mean('after') };
}

export const HI_SCALE = ['Awkward', 'A bit stiff', 'Fine', 'Good', 'Great'];
