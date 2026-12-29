import { query, tx } from './db.js';
import { HttpError } from './http-error.js';

export const MAX_QTY = 999, MAX_CUSTOM_ALBUMS = 50;

/** Enregistre (ou met à jour) une série et la liste de ses cartes. */
export async function upsertSet(c, s) {
  await c.query(
    `INSERT INTO sets(lang, set_id, name, total, official, release_date, logo, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7, now())
     ON CONFLICT (lang, set_id) DO UPDATE SET name = EXCLUDED.name, total = EXCLUDED.total, official = EXCLUDED.official,
       release_date = EXCLUDED.release_date, logo = EXCLUDED.logo, updated_at = now()`,
    [s.lang, s.setId, s.name, s.total, s.official ?? null, s.releaseDate ?? null, s.logo ?? null]
  );
  if (s.cardIds?.length) {
    await c.query(
      `INSERT INTO set_cards(lang, card_id, set_id) SELECT $1::text, x, $2::text FROM unnest($3::text[]) AS x
       ON CONFLICT (lang, card_id) DO NOTHING`,
      [s.lang, s.setId, s.cardIds]
    );
  }
}
export async function setIsFresh(lang, setId) {
  const r = await query(`SELECT 1 FROM sets WHERE lang = $1 AND set_id = $2 AND updated_at > now() - interval '7 days'`, [lang, setId]);
  return r.rowCount > 0;
}

/** L'album d'une série est créé automatiquement, nommé d'après la série. */
export async function ensureSetAlbum(c, userId, lang, setId, name) {
  const r = await c.query(
    `INSERT INTO albums(user_id, kind, lang, set_id, name) VALUES ($1, 'set', $2, $3, $4)
     ON CONFLICT (user_id, lang, set_id) WHERE kind = 'set' DO UPDATE SET name = albums.name RETURNING id, name`,
    [userId, lang, setId, name]
  );
  return r.rows[0];
}

async function customAlbum(c, userId, albumId) {
  const r = await c.query(`SELECT id, name FROM albums WHERE id = $1 AND user_id = $2 AND kind = 'custom'`, [albumId, userId]).catch(() => ({ rowCount: 0, rows: [] }));
  if (!r.rowCount) throw new HttpError(404, 'Album introuvable.');
  return r.rows[0];
}

/** Ajoute 1 exemplaire à la collection ; l'album de la série est créé si besoin ; option : aussi dans un album perso. */
export async function addCard(userId, card, { albumId = null, qty = 1 } = {}) {
  return tx(async (c) => {
    if (albumId) await customAlbum(c, userId, albumId);
    const album = await ensureSetAlbum(c, userId, card.lang, card.setId, card.setName);
    const h = await c.query(
      `INSERT INTO holdings(user_id, lang, card_id, set_id, name, image, qty) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (user_id, lang, card_id) DO UPDATE SET qty = LEAST(${MAX_QTY}, holdings.qty + $7) RETURNING qty`,
      [userId, card.lang, card.id, card.setId, card.name, card.image ?? null, qty]
    );
    if (albumId) {
      await c.query(`INSERT INTO album_items(album_id, user_id, lang, card_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [albumId, userId, card.lang, card.id]);
    }
    return { qty: h.rows[0].qty, album };
  });
}

/** Fixe la quantité d'une carte (0 = retirer de la collection). */
export async function setQty(userId, lang, cardId, qty) {
  if (!Number.isInteger(qty) || qty < 0 || qty > MAX_QTY) throw new HttpError(400, 'Quantité invalide.');
  return tx(async (c) => {
    const h = await c.query('SELECT qty FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3 FOR UPDATE', [userId, lang, cardId]);
    if (!h.rowCount) throw new HttpError(404, 'Carte absente de votre collection.');
    const committed = Number((await c.query(`SELECT COALESCE(SUM(qty), 0) AS n FROM listings WHERE user_id = $1 AND lang = $2 AND card_id = $3 AND status = 'active'`, [userId, lang, cardId])).rows[0].n);
    if (qty < committed) throw new HttpError(409, `${committed} exemplaire(s) sont en vente ou proposés à l'échange : retirez d'abord l'annonce.`);
    if (qty === 0) await c.query('DELETE FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId]);
    else await c.query('UPDATE holdings SET qty = $4 WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId, qty]);
    return { qty };
  });
}

export async function getHolding(userId, lang, cardId) {
  return (await query('SELECT qty FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId])).rows[0] || null;
}

export async function createCustomAlbum(userId, name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (n.length < 1 || n.length > 40) throw new HttpError(400, 'Nom de l\'album : 1 à 40 caractères.');
  const count = Number((await query(`SELECT count(*) AS n FROM albums WHERE user_id = $1 AND kind = 'custom'`, [userId])).rows[0].n);
  if (count >= MAX_CUSTOM_ALBUMS) throw new HttpError(409, `Limite de ${MAX_CUSTOM_ALBUMS} albums personnalisés atteinte.`);
  return (await query(`INSERT INTO albums(user_id, kind, name) VALUES ($1, 'custom', $2) RETURNING id, name`, [userId, n])).rows[0];
}
export async function renameCustomAlbum(userId, albumId, name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (n.length < 1 || n.length > 40) throw new HttpError(400, 'Nom de l\'album : 1 à 40 caractères.');
  const r = await query(`UPDATE albums SET name = $3 WHERE id = $1 AND user_id = $2 AND kind = 'custom' RETURNING id`, [albumId, userId, n]).catch(() => ({ rowCount: 0 }));
  if (!r.rowCount) throw new HttpError(404, 'Album introuvable (seuls les albums personnalisés se renomment).');
}
export async function deleteCustomAlbum(userId, albumId) {
  const r = await query(`DELETE FROM albums WHERE id = $1 AND user_id = $2 AND kind = 'custom'`, [albumId, userId]).catch(() => ({ rowCount: 0 }));
  if (!r.rowCount) throw new HttpError(404, 'Album introuvable (les albums de série ne se suppriment pas).');
}
export async function addToCustomAlbum(userId, albumId, lang, cardId) {
  return tx(async (c) => {
    await customAlbum(c, userId, albumId);
    if (!(await c.query('SELECT 1 FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId])).rowCount) {
      throw new HttpError(409, 'Ajoutez d\'abord cette carte à votre collection.');
    }
    await c.query('INSERT INTO album_items(album_id, user_id, lang, card_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [albumId, userId, lang, cardId]);
  });
}
export async function removeFromCustomAlbum(userId, albumId, lang, cardId) {
  const r = await query(
    `DELETE FROM album_items WHERE album_id = $1 AND lang = $3 AND card_id = $4 AND EXISTS (SELECT 1 FROM albums WHERE id = $1 AND user_id = $2)`,
    [albumId, userId, lang, cardId]
  ).catch(() => ({ rowCount: 0 }));
  if (!r.rowCount) throw new HttpError(404, 'Carte absente de cet album.');
}

/** Albums de l'utilisateur avec la jauge « détenues / total de la série ». */
export async function listAlbums(userId) {
  const r = await query(
    `SELECT a.id, a.kind, a.name, a.lang, a.set_id, s.total, s.official, s.logo, s.release_date,
       (CASE WHEN a.kind = 'set'
          THEN (SELECT h.image FROM holdings h WHERE h.user_id = a.user_id AND h.lang = a.lang AND h.set_id = a.set_id ORDER BY h.card_id LIMIT 1)
          ELSE (SELECT h.image FROM album_items i JOIN holdings h ON h.user_id = i.user_id AND h.lang = i.lang AND h.card_id = i.card_id WHERE i.album_id = a.id ORDER BY h.name LIMIT 1) END) AS cover,
       (CASE WHEN a.kind = 'set'
          THEN (SELECT count(*) FROM holdings h WHERE h.user_id = a.user_id AND h.lang = a.lang AND h.set_id = a.set_id)
          ELSE (SELECT count(*) FROM album_items i WHERE i.album_id = a.id) END)::int AS owned
     FROM albums a LEFT JOIN sets s ON s.lang = a.lang AND s.set_id = a.set_id
     WHERE a.user_id = $1
     ORDER BY (a.kind = 'custom'), s.release_date DESC NULLS LAST, a.name`,
    [userId]
  );
  return r.rows;
}

export async function getAlbum(userId, albumId) {
  const a = await query(
    `SELECT a.id, a.kind, a.name, a.lang, a.set_id, s.total, s.official, s.logo
     FROM albums a LEFT JOIN sets s ON s.lang = a.lang AND s.set_id = a.set_id WHERE a.id = $1 AND a.user_id = $2`,
    [albumId, userId]
  ).catch(() => ({ rows: [] }));
  const album = a.rows[0];
  if (!album) return null;
  const items = album.kind === 'set'
    ? await query(`SELECT lang, card_id, name, image, qty FROM holdings WHERE user_id = $1 AND lang = $2 AND set_id = $3 ORDER BY card_id`, [userId, album.lang, album.set_id])
    : await query(
        `SELECT h.lang, h.card_id, h.name, h.image, h.qty FROM album_items i
         JOIN holdings h ON h.user_id = i.user_id AND h.lang = i.lang AND h.card_id = i.card_id
         WHERE i.album_id = $1 ORDER BY h.name, h.card_id`, [albumId]);
  return { ...album, items: items.rows };
}

/** Albums personnalisés (pour les listes déroulantes). */
export async function customAlbums(userId) {
  return (await query(`SELECT id, name FROM albums WHERE user_id = $1 AND kind = 'custom' ORDER BY name`, [userId])).rows;
}

export async function myHoldings(userId, limit = 200) {
  return (await query('SELECT lang, card_id, name, image, qty FROM holdings WHERE user_id = $1 ORDER BY name, card_id LIMIT $2', [userId, limit])).rows;
}

/** Pour l'accueil : où en est le nouveau membre ? */
export async function onboardingStats(userId) {
  const r = await query(
    `SELECT (SELECT count(*) FROM holdings WHERE user_id = $1)::int AS cards,
            (SELECT count(*) FROM listings WHERE user_id = $1)::int AS listings,
            (SELECT count(*) FROM offers WHERE buyer_id = $1 OR seller_id = $1)::int AS offers`, [userId]);
  return r.rows[0];
}
