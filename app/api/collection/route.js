import { route, ok, readJson, int } from '../../../lib/http.js';
import { addCard, setQty } from '../../../lib/collection.js';
import { loadCardForCollection } from '../../../lib/cards-service.js';

export const dynamic = 'force-dynamic';

// Ajouter 1 exemplaire (l'album de la série est créé automatiquement), éventuellement aussi dans un album perso.
export const POST = route(async ({ req, user }) => {
  const b = await readJson(req);
  const card = await loadCardForCollection(b.id, b.lang);
  return ok(await addCard(user.id, card, { albumId: b.albumId || null }));
});
// Fixer la quantité (0 = retirer de la collection).
export const PATCH = route(async ({ req, user }) => {
  const b = await readJson(req);
  return ok(await setQty(user.id, String(b.lang), String(b.id), int(b.qty, { min: 0, max: 999, label: 'Quantité' })));
});
