import { tx } from './db.js';
import { getCard, getSet } from './tcgdex.js';
import { upsertSet, setIsFresh } from './collection.js';
import { HttpError } from './http-error.js';
import { isLang } from './langs.js';
import { isValidId } from './ids.js';

/** Récupère la carte via TCGdex et s'assure que sa série (nom, nombre de cartes, liste) est connue en base. */
export async function loadCardForCollection(id, lang) {
  if (!isLang(lang) || !isValidId(id)) throw new HttpError(400, 'Carte ou langue invalide.');
  let card;
  try { card = await getCard(id, lang); } catch { throw new HttpError(502, 'Le service de prix ne répond pas. Réessayez dans un instant.'); }
  if (!card) throw new HttpError(404, 'Carte introuvable dans cette langue.');
  if (!card.setId) throw new HttpError(409, 'Cette carte n\'est rattachée à aucune série.');
  if (!(await setIsFresh(lang, card.setId))) {
    const set = await getSet(lang, card.setId).catch(() => null);
    await tx((c) => upsertSet(c, {
      lang, setId: card.setId, name: set?.name || card.setName || card.setId,
      total: Math.max(set?.total || card.setTotal || 0, 1), official: set?.official ?? null,
      releaseDate: set?.releaseDate ?? null, logo: set?.logo ?? null, cardIds: set?.cards.map((x) => x.id) || [card.id],
    }));
  }
  return { lang, id: card.id, setId: card.setId, setName: card.setName || card.setId, name: card.name, image: card.imageLow, pricing: card.pricing };
}
