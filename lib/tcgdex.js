// Client de l'API REST TCGdex v2 : https://tcgdex.dev/fr/rest
// Règles de la documentation : requêtes GET en HTTPS, réponses JSON, aucune clé, pas de limite officielle
// (on met donc en cache), 404 + JSON pour une ressource ou une langue inconnue.
import { computeVerdict } from './verdict.js';
import { isLang } from './langs.js';
import { isValidId } from './ids.js';

export { isValidId };
export const PAGE_SIZE = 24;
const root = () => process.env.TCGDEX_BASE || 'https://api.tcgdex.net/v2';
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const num = (n) => (isNum(n) ? n : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, revalidate, attempts = 2) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        next: { revalidate },
      });
      if (res.status === 404) return null; // ressource ou langue inconnue
      if (!res.ok) {
        const e = new Error(`TCGdex ${res.status}`);
        e.retry = res.status === 429 || res.status >= 500;
        throw e;
      }
      return await res.json();
    } catch (e) {
      if (e.retry === false || i >= attempts - 1) throw e;
      await sleep(300);
    }
  }
}

// Images : l'API donne une URL sans extension ; on ajoute qualité et format (high 600x825, low 245x337).
export const imageUrl = (img, quality = 'low') =>
  typeof img === 'string' && img ? `${img}/${quality}.webp` : null;

// Valeur normale, sinon valeur "holo" (cartes uniquement holo).
const pick = (cm, key) => (isNum(cm[key]) ? cm[key] : isNum(cm[`${key}-holo`]) ? cm[`${key}-holo`] : null);

/** `pricing.cardmarket` vaut null quand la carte n'est pas listée sur Cardmarket. */
export function normalizePricing(card) {
  const cm = card?.pricing?.cardmarket;
  if (!cm || typeof cm !== 'object') return null;
  const out = {
    unit: cm.unit || 'EUR',
    updated: cm.updated || null,
    trend: pick(cm, 'trend'), avg: pick(cm, 'avg'), low: pick(cm, 'low'),
    avg1: pick(cm, 'avg1'), avg7: pick(cm, 'avg7'), avg30: pick(cm, 'avg30'),
  };
  return ['trend', 'avg', 'low', 'avg1', 'avg7', 'avg30'].some((k) => isNum(out[k])) ? out : null;
}

const VARIANT_LABELS = { normal: 'Normale', reverse: 'Reverse holo', holo: 'Holo', 'first-edition': 'Première édition' };

/** Prix par variante (`variants_detailed[].pricing.cardmarket`), quand l'API les fournit. */
export function variantPrices(card) {
  const out = [];
  for (const v of Array.isArray(card?.variants_detailed) ? card.variants_detailed : []) {
    const cm = v?.pricing?.cardmarket;
    if (!cm || !isNum(cm.trend)) continue;
    const parts = [VARIANT_LABELS[v.type] || String(v.type || '')];
    if (v.subtype) parts.push(String(v.subtype));
    if (Array.isArray(v.stamp)) parts.push(...v.stamp.map(String));
    out.push({ label: parts.filter(Boolean).join(' · '), trend: cm.trend, low: num(cm.low), avg: num(cm.avg) });
  }
  return out;
}

// Le filtre `name=` accepte des préfixes (eq:, not:, gt:…), `*` et `|` : on les neutralise.
const PREFIX_RE = /^\s*(notlike|like|notnull|null|neq|eq|not|gte|lte|gt|lt)\s*:/i;
export function cleanQuery(q) {
  let s = String(q || '').replace(/[*|]/g, ' ').trim();
  while (PREFIX_RE.test(s)) s = s.replace(PREFIX_RE, '').trim();
  return s.replace(/\s+/g, ' ').slice(0, 60);
}

/** Identifiants des séries TCG Pocket (cartes numériques, sans prix) : série `tcgp`. */
export async function getPocketSetIds(lang) {
  if (!isLang(lang)) return [];
  try {
    const s = await getJson(`${root()}/${lang}/series/tcgp`, 86400);
    return (s?.sets || []).map((x) => x?.id).filter(isValidId);
  } catch {
    return []; // on affiche alors toutes les cartes plutôt que d'échouer
  }
}
const isPocketCard = (id, pocket) => pocket.some((p) => id.startsWith(`${p}-`));

export async function searchCards(query, lang, page = 1) {
  const name = cleanQuery(query);
  if (name.length < 2 || !isLang(lang)) return { cards: [], hasMore: false };
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), 50);
  const url = `${root()}/${lang}/cards?name=${encodeURIComponent(name)}&pagination:page=${p}&pagination:itemsPerPage=${PAGE_SIZE}`;
  const [data, pocket] = await Promise.all([getJson(url, 3600), getPocketSetIds(lang)]);
  if (!Array.isArray(data)) return { cards: [], hasMore: false };
  const cards = data
    .filter((c) => c && isValidId(c.id) && !isPocketCard(c.id, pocket))
    .map((c) => ({ id: c.id, name: c.name || c.id, localId: c.localId ?? '', image: imageUrl(c.image, 'low') }));
  return { cards, hasMore: data.length >= PAGE_SIZE };
}

export async function getCard(id, lang) {
  if (!isValidId(id) || !isLang(lang)) return null;
  const c = await getJson(`${root()}/${lang}/cards/${encodeURIComponent(id)}`, 3600);
  if (!c || !c.id) return null;
  const pricing = normalizePricing(c);
  return {
    id: c.id, lang, name: c.name || c.id, localId: c.localId ?? '',
    rarity: c.rarity || null, setName: c.set?.name || null, setId: isValidId(c.set?.id) ? c.set.id : null, setTotal: c.set?.cardCount?.total ?? null,
    image: imageUrl(c.image, 'high'), imageLow: imageUrl(c.image, 'low'),
    pricing, variantPrices: variantPrices(c), verdict: computeVerdict(pricing),
  };
}

/** Liste des sets, triée par défaut par date de sortie (de la plus ancienne à la plus récente). */
export async function listSets(lang) {
  const data = await getJson(`${root()}/${lang}/sets`, 3600);
  return Array.isArray(data) ? data.filter((s) => s && isValidId(s.id)).map((s) => ({ id: s.id, name: s.name })) : [];
}

export async function getSet(lang, id) {
  const s = await getJson(`${root()}/${lang}/sets/${encodeURIComponent(id)}`, 3600);
  if (!s) return null;
  const cards = (s.cards || []).filter((c) => c && isValidId(c.id))
    .map((c) => ({ id: c.id, name: c.name || c.id, localId: c.localId ?? '', image: imageUrl(c.image, 'low') }));
  return {
    id: s.id, name: s.name, releaseDate: s.releaseDate || null, serieId: s.serie?.id || null,
    total: cards.length || s.cardCount?.total || 0, official: s.cardCount?.official ?? null,
    logo: typeof s.logo === 'string' && s.logo ? `${s.logo}.webp` : null,
    cards,
  };
}

/**
 * Les `n` séries physiques les plus récentes (hors TCG Pocket), triées par date de sortie.
 * La liste `/sets` n'est PAS classée par date : on lit donc la date de chaque série (quelques centaines de petites requêtes).
 * Les séries annoncées mais pas encore sorties sont ignorées. `only` : identifiants imposés (remplace la sélection automatique).
 */
export async function recentSets(lang, n = 4, only = [], today = new Date().toISOString().slice(0, 10)) {
  const [sets, pocket] = await Promise.all([listSets(lang), getPocketSetIds(lang)]);
  const physical = sets.filter((s) => !pocket.includes(s.id));
  const wanted = only.length ? physical.filter((s) => only.includes(s.id)) : physical;
  const details = [];
  for (let i = 0; i < wanted.length; i += 8) {
    const part = await Promise.all(wanted.slice(i, i + 8).map((s) => getSet(lang, s.id).catch(() => null)));
    details.push(...part);
  }
  const ok = details.filter((s) => s && s.serieId !== 'tcgp');
  if (only.length) return ok;
  return ok
    .filter((s) => s.releaseDate && s.releaseDate <= today)
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate) || a.id.localeCompare(b.id))
    .slice(-n);
}
