const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
export const MIN_PRICE = 2; // en dessous, les variations en % ne veulent rien dire

const dayMs = (d) => Date.parse(`${d}T00:00:00Z`);

/** Choisit le relevé le plus proche de `target` jours avant `today` (entre 2 et 14 jours). */
export function pickBaselineDay(days, today, target = 10) {
  const cands = days
    .filter((d) => d < today)
    .map((d) => ({ day: d, age: Math.round((dayMs(today) - dayMs(d)) / 864e5) }))
    .filter((x) => x.age >= 2 && x.age <= 14);
  if (!cands.length) return null;
  cands.sort((a, b) => Math.abs(a.age - target) - Math.abs(b.age - target) || b.age - a.age);
  return cands[0];
}

/** Repli tant que l'historique est trop court : moyenne 7 jours de la source. */
export function approxBaseline(current) {
  const out = {};
  for (const [k, v] of Object.entries(current)) if (isNum(v.a7)) out[k] = { t: v.a7 };
  return out;
}

/** current/baseline : { "fr:base1-4": { n, i, s, t, a7 } } */
export function computeMovers(current, baseline, { limit = 10, minPrice = MIN_PRICE } = {}) {
  const rows = [];
  for (const [key, c] of Object.entries(current)) {
    const b = baseline[key];
    if (!b || !isNum(c.t) || !isNum(b.t) || c.t < minPrice || b.t < minPrice) continue;
    rows.push({ key, name: c.n, image: c.i || null, set: c.s || null, price: c.t, before: b.t, pct: (c.t / b.t - 1) * 100 });
  }
  const up = rows.filter((r) => r.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, limit);
  const down = rows.filter((r) => r.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, limit);
  return { up, down };
}
