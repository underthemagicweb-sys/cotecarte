import { NextResponse } from 'next/server';
import { currentUser } from './session.js';

import { HttpError } from './http-error.js';
export { HttpError };
export const ok = (body = {}, init) => NextResponse.json(body, init);
export const fail = (status, error) => NextResponse.json({ error }, { status });

/** Refuse les requêtes d'écriture venant d'un autre site (en plus du cookie SameSite=Lax). */
export function sameOrigin(req) {
  const origin = req.headers.get('origin');
  if (!origin) return true; // clients non navigateur
  try { return new URL(origin).host === req.headers.get('host'); } catch { return false; }
}

export function route(fn, { auth = true, verified = false, write = true } = {}) {
  return async (req, ctx) => {
    try {
      if (write && !sameOrigin(req)) throw new HttpError(403, 'Origine refusée.');
      const user = auth ? await currentUser() : null;
      if (auth && !user) throw new HttpError(401, 'Connexion requise.');
      if (verified && !user.verified) throw new HttpError(403, 'Confirmez votre adresse e-mail pour utiliser cette fonction.');
      return await fn({ req, user, params: ctx?.params || {} });
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message);
      console.error(e);
      return fail(500, 'Erreur serveur. Réessayez dans un instant.');
    }
  };
}

export async function readJson(req, max = 20000) {
  const t = await req.text();
  if (t.length > max) throw new HttpError(413, 'Requête trop volumineuse.');
  try { const v = JSON.parse(t || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch { throw new HttpError(400, 'JSON invalide.'); }
}

export function str(v, { min = 0, max = 200, label = 'Champ' } = {}) {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (s.length < min || s.length > max) throw new HttpError(400, `${label} : ${min ? `entre ${min} et ${max}` : `${max} au maximum`} caractères.`);
  return s;
}
export function int(v, { min = 0, max = 999, label = 'Nombre' } = {}) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} invalide (${min} à ${max}).`);
  return n;
}
/** "12,50" ou 12.5 -> 1250 centimes. */
export function priceToCents(v, label = 'Prix') {
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/\s/g, ''));
  if (!Number.isFinite(n) || n < 0.1 || n > 100000) throw new HttpError(400, `${label} invalide (0,10 € à 100 000 €).`);
  return Math.round(n * 100);
}

export const clientIp = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
