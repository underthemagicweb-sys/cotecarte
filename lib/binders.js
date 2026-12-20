import { isLang } from './langs.js';
import { isValidId } from './ids.js';

export const STORAGE_KEY = 'cotecarte:classeurs:v1';
export const MAX_BINDERS = 50, MAX_CARDS = 500, MAX_QTY = 999;

export const emptyState = () => ({ v: 1, binders: [] });
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const cardKey = (c) => `${c.lang}:${c.id}`;
const cleanName = (n) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 40) : '');
const clampQty = (n) => (Number.isFinite(n) ? Math.min(MAX_QTY, Math.floor(n)) : 0);
const mapBinder = (s, id, fn) => ({ ...s, binders: s.binders.map((b) => (b.id === id ? fn(b) : b)) });

export function createBinder(s, name, id = newId(), now = Date.now()) {
  const n = cleanName(name);
  if (!n || s.binders.length >= MAX_BINDERS) return s;
  return { ...s, binders: [...s.binders, { id, name: n, createdAt: now, cards: [] }] };
}
export function renameBinder(s, id, name) {
  const n = cleanName(name);
  return n ? mapBinder(s, id, (b) => ({ ...b, name: n })) : s;
}
export const deleteBinder = (s, id) => ({ ...s, binders: s.binders.filter((b) => b.id !== id) });

export function addCard(s, binderId, card, qty = 1) {
  if (!isLang(card?.lang) || !isValidId(card?.id)) return s;
  return mapBinder(s, binderId, (b) => {
    const i = b.cards.findIndex((c) => cardKey(c) === cardKey(card));
    if (i >= 0) return { ...b, cards: b.cards.map((c, j) => (j === i ? { ...c, qty: Math.min(MAX_QTY, c.qty + qty) } : c)) };
    if (b.cards.length >= MAX_CARDS) return b;
    return { ...b, cards: [...b.cards, { id: card.id, lang: card.lang, qty: Math.max(1, Math.min(MAX_QTY, qty)) }] };
  });
}
export function setQty(s, binderId, key, qty) {
  const q = clampQty(qty);
  return mapBinder(s, binderId, (b) => ({
    ...b,
    cards: q <= 0 ? b.cards.filter((c) => cardKey(c) !== key) : b.cards.map((c) => (cardKey(c) === key ? { ...c, qty: q } : c)),
  }));
}

/** Valide toute donnée lue du navigateur ou importée : ne laisse passer que du propre. */
export function sanitize(raw) {
  const out = emptyState();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.binders)) return out;
  const seen = new Set();
  for (const b of raw.binders.slice(0, MAX_BINDERS)) {
    const name = cleanName(b?.name);
    if (!b || !isValidId(b.id) || seen.has(b.id) || !name) continue;
    seen.add(b.id);
    const keys = new Set(), cards = [];
    for (const c of (Array.isArray(b.cards) ? b.cards : []).slice(0, MAX_CARDS)) {
      if (!c || !isLang(c.lang) || !isValidId(c.id) || keys.has(cardKey(c))) continue;
      const qty = clampQty(c.qty);
      if (qty < 1) continue;
      keys.add(cardKey(c));
      cards.push({ id: c.id, lang: c.lang, qty });
    }
    out.binders.push({ id: b.id, name, createdAt: Number.isFinite(b.createdAt) ? b.createdAt : 0, cards });
  }
  return out;
}

export function loadState(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage.getItem(STORAGE_KEY) || 'null')); } catch { return emptyState(); }
}
export function saveState(s, storage = globalThis.localStorage) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
