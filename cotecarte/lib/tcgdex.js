import { computeVerdict } from './verdict.js';

const base = () => process.env.TCGDEX_BASE || 'https://api.tcgdex.net/v2/fr';
const ID_RE = /^[A-Za-z0-9._-]{1,40}$/;

export const isValidId = (id) => typeof id === 'string' && ID_RE.test(id);
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

async function getJson(url, revalidate) {
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
    next: { revalidate },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`TCGdex ${res.status}`);
  return res.json();
}

export const imageUrl = (img, quality = 'low') =>
  typeof img === 'string' && img ? `${img}/${quality}.webp` : null;

// Prend la valeur normale, sinon la valeur "holo" (cartes uniquement holo).
const pick = (cm, key) => (isNum(cm[key]) ? cm[key] : isNum(cm[`${key}-holo`]) ? cm[`${key}-holo`] : null);

export function normalizePricing(card) {
  const cm = card?.pricing?.cardmarket;
  if (!cm || typeof cm !== 'object') return null;
  const out = {
    unit: cm.unit || 'EUR',
    updated: cm.updated || null,
    trend: pick(cm, 'trend'),
    avg: pick(cm, 'avg'),
    low: pick(cm, 'low'),
    avg1: pick(cm, 'avg1'),
    avg7: pick(cm, 'avg7'),
    avg30: pick(cm, 'avg30'),
  };
  const hasAny = ['trend', 'avg', 'low', 'avg1', 'avg7', 'avg30'].some((k) => isNum(out[k]));
  return hasAny ? out : null;
}

export async function searchCards(query) {
  const name = String(query || '').trim();
  if (name.length < 2) return [];
  const url = `${base()}/cards?name=${encodeURIComponent(name)}&pagination:page=1&pagination:itemsPerPage=24`;
  const data = await getJson(url, 3600);
  if (!Array.isArray(data)) return [];
  return data
    .filter((c) => c && isValidId(c.id))
    .map((c) => ({ id: c.id, name: c.name || c.id, localId: c.localId ?? '', image: imageUrl(c.image, 'low') }));
}

export async function getCard(id) {
  if (!isValidId(id)) return null;
  const c = await getJson(`${base()}/cards/${encodeURIComponent(id)}`, 3600);
  if (!c || !c.id) return null;
  const pricing = normalizePricing(c);
  return {
    id: c.id,
    name: c.name || c.id,
    localId: c.localId ?? '',
    rarity: c.rarity || null,
    setName: c.set?.name || null,
    image: imageUrl(c.image, 'high'),
    pricing,
    verdict: computeVerdict(pricing),
  };
}
