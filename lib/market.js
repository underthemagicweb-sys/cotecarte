import { query, tx } from './db.js';
import { HttpError } from './http-error.js';
import { ensureSetAlbum } from './collection.js';
import { rateLimit } from './auth.js';

export const CONDITIONS = ['MT', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO'];
export const CONDITION_LABELS = { MT: 'Mint', NM: 'Near Mint', EX: 'Excellent', GD: 'Bon', LP: 'Légèrement joué', PL: 'Joué', PO: 'Abîmé' };
const MAX_ACTIVE_LISTINGS = 100, MAX_OPEN_OFFERS = 30;

const SELLER = `u.display_name AS seller_name, (u.email_verified_at IS NOT NULL) AS seller_verified,
  (SELECT count(*)::int FROM offers o WHERE o.status = 'completed' AND (o.buyer_id = u.id OR o.seller_id = u.id)) AS seller_done`;
const MISSING_FOR_ME = `
  EXISTS (SELECT 1 FROM albums a WHERE a.user_id = $1 AND a.kind = 'set' AND a.lang = l.lang AND a.set_id = l.set_id)
  AND NOT EXISTS (SELECT 1 FROM holdings h WHERE h.user_id = $1 AND h.lang = l.lang AND h.card_id = l.card_id)`;
const uuidQuery = (text, params) => query(text, params).catch((e) => { if (e.code === '22P02') return { rows: [], rowCount: 0 }; throw e; });

export async function createListing(userId, { lang, cardId, condition, qty, priceCents = null, acceptsTrade = false, note = null, refCents = null }) {
  if (!CONDITIONS.includes(condition)) throw new HttpError(400, 'État de la carte invalide.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new HttpError(400, 'Quantité invalide (1 à 99).');
  if (priceCents == null && !acceptsTrade) throw new HttpError(400, 'Indiquez un prix, ou acceptez les échanges.');
  return tx(async (c) => {
    const h = await c.query('SELECT set_id, name, image, qty FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3 FOR UPDATE', [userId, lang, cardId]);
    if (!h.rowCount) throw new HttpError(409, 'Cette carte n\'est pas dans votre collection.');
    const committed = Number((await c.query(`SELECT COALESCE(SUM(qty), 0) AS n FROM listings WHERE user_id = $1 AND lang = $2 AND card_id = $3 AND status = 'active'`, [userId, lang, cardId])).rows[0].n);
    if (committed + qty > h.rows[0].qty) throw new HttpError(409, `Vous possédez ${h.rows[0].qty} exemplaire(s), dont ${committed} déjà en annonce.`);
    const active = Number((await c.query(`SELECT count(*) AS n FROM listings WHERE user_id = $1 AND status = 'active'`, [userId])).rows[0].n);
    if (active >= MAX_ACTIVE_LISTINGS) throw new HttpError(409, `Limite de ${MAX_ACTIVE_LISTINGS} annonces actives atteinte.`);
    const r = await c.query(
      `INSERT INTO listings(user_id, lang, card_id, set_id, card_name, image, condition, qty, price_cents, ref_cents, accepts_trade, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [userId, lang, cardId, h.rows[0].set_id, h.rows[0].name, h.rows[0].image, condition, qty, priceCents, refCents, !!acceptsTrade, note || null]
    );
    return r.rows[0].id;
  });
}

export async function cancelListing(userId, listingId) {
  return tx(async (c) => {
    const r = await c.query(`UPDATE listings SET status = 'closed' WHERE id = $1 AND user_id = $2 AND status = 'active' RETURNING id`, [listingId, userId]).catch((e) => { if (e.code === '22P02') return { rowCount: 0 }; throw e; });
    if (!r.rowCount) throw new HttpError(404, 'Annonce introuvable.');
    await c.query(`UPDATE offers SET status = 'cancelled', updated_at = now() WHERE listing_id = $1 AND status IN ('pending','accepted')`, [listingId]);
  });
}

export async function listingsForCard(lang, cardId) {
  return (await query(
    `SELECT l.id, l.user_id, l.condition, l.qty, l.price_cents, l.ref_cents, l.accepts_trade, l.note, l.created_at, ${SELLER}
     FROM listings l JOIN users u ON u.id = l.user_id
     WHERE l.status = 'active' AND l.lang = $1 AND l.card_id = $2
     ORDER BY l.price_cents NULLS LAST, l.created_at LIMIT 50`, [lang, cardId])).rows;
}

export async function browseListings({ lang, q = '', page = 1 }) {
  const term = String(q).trim().slice(0, 60).replace(/[\\%_]/g, (m) => `\\${m}`);
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), 100);
  return (await query(
    `SELECT l.id, l.user_id, l.lang, l.card_id, l.card_name, l.image, l.condition, l.qty, l.price_cents, l.ref_cents, l.accepts_trade, ${SELLER}
     FROM listings l JOIN users u ON u.id = l.user_id
     WHERE l.status = 'active' AND l.lang = $1 AND ($2 = '' OR l.card_name ILIKE '%' || $2 || '%')
     ORDER BY l.created_at DESC LIMIT 24 OFFSET $3`, [lang, term, (p - 1) * 24])).rows;
}

export async function myListings(userId) {
  return (await query(
    `SELECT l.id, l.lang, l.card_id, l.card_name, l.image, l.condition, l.qty, l.price_cents, l.accepts_trade,
       (SELECT count(*)::int FROM offers o WHERE o.listing_id = l.id AND o.status IN ('pending','accepted')) AS open_offers
     FROM listings l WHERE l.user_id = $1 AND l.status = 'active' ORDER BY l.created_at DESC`, [userId])).rows;
}

/** Cartes qui manquent à mes albums de série et que d'autres vendent, les meilleures affaires d'abord. */
export async function matchesForSale(userId, limit = 30) {
  return (await query(
    `SELECT l.id, l.user_id, l.lang, l.card_id, l.card_name, l.image, l.condition, l.qty, l.price_cents, l.ref_cents, l.accepts_trade, ${SELLER}
     FROM listings l JOIN users u ON u.id = l.user_id
     WHERE l.status = 'active' AND l.user_id <> $1 AND l.price_cents IS NOT NULL AND ${MISSING_FOR_ME}
     ORDER BY (l.price_cents::float / NULLIF(l.ref_cents, 0)) NULLS LAST, l.created_at DESC LIMIT $2`, [userId, limit])).rows;
}

/** Échanges à double sens : le vendeur a une carte qui me manque, et j'ai un double qui lui manque. */
export async function tradeMatches(userId, maxSellers = 15) {
  const theirs = (await query(
    `SELECT l.id AS listing_id, l.user_id AS seller_id, l.lang, l.card_id, l.card_name, l.image, u.display_name AS seller_name
     FROM listings l JOIN users u ON u.id = l.user_id
     WHERE l.status = 'active' AND l.accepts_trade AND l.user_id <> $1 AND ${MISSING_FOR_ME}
     ORDER BY l.created_at DESC LIMIT 200`, [userId])).rows;
  const bySeller = new Map();
  for (const t of theirs) {
    if (!bySeller.has(t.seller_id)) bySeller.set(t.seller_id, { sellerId: t.seller_id, sellerName: t.seller_name, want: [], give: [] });
    bySeller.get(t.seller_id).want.push({ listingId: t.listing_id, lang: t.lang, cardId: t.card_id, name: t.card_name, image: t.image });
  }
  const out = [];
  for (const s of [...bySeller.values()].slice(0, maxSellers)) {
    const give = (await query(
      `SELECT h.lang, h.card_id, h.name, h.image FROM holdings h
       WHERE h.user_id = $1 AND h.qty >= 2
         AND EXISTS (SELECT 1 FROM albums a WHERE a.user_id = $2 AND a.kind = 'set' AND a.lang = h.lang AND a.set_id = h.set_id)
         AND NOT EXISTS (SELECT 1 FROM holdings x WHERE x.user_id = $2 AND x.lang = h.lang AND x.card_id = h.card_id)
       LIMIT 6`, [userId, s.sellerId])).rows;
    if (give.length) out.push({ ...s, give: give.map((g) => ({ lang: g.lang, cardId: g.card_id, name: g.name, image: g.image })) });
  }
  return out;
}

/** Mes doubles (2 exemplaires ou plus) non encore mis en annonce : à proposer en vente ou en échange. */
export async function mySurplus(userId) {
  return (await query(
    `SELECT h.lang, h.card_id, h.name, h.image, h.qty,
       h.qty - COALESCE((SELECT SUM(l.qty) FROM listings l WHERE l.user_id = h.user_id AND l.lang = h.lang AND l.card_id = h.card_id AND l.status = 'active'), 0)::int AS free
     FROM holdings h WHERE h.user_id = $1 AND h.qty >= 2 ORDER BY h.name LIMIT 100`, [userId])).rows.filter((r) => r.free >= 1);
}

export async function createOffer(userId, { listingId, kind, giveLang, giveCardId, note = null }) {
  if (!['buy', 'trade'].includes(kind)) throw new HttpError(400, 'Type d\'offre invalide.');
  return tx(async (c) => {
    const l = await c.query('SELECT * FROM listings WHERE id = $1 FOR UPDATE', [listingId]).catch((e) => { if (e.code === '22P02') return { rowCount: 0, rows: [] }; throw e; });
    const listing = l.rows[0];
    if (!listing || listing.status !== 'active') throw new HttpError(404, 'Annonce introuvable ou terminée.');
    if (listing.user_id === userId) throw new HttpError(400, 'Vous ne pouvez pas répondre à votre propre annonce.');
    const open = Number((await c.query(`SELECT count(*) AS n FROM offers WHERE buyer_id = $1 AND status IN ('pending','accepted')`, [userId])).rows[0].n);
    if (open >= MAX_OPEN_OFFERS) throw new HttpError(409, `Limite de ${MAX_OPEN_OFFERS} offres en cours atteinte.`);
    if ((await c.query(`SELECT 1 FROM offers WHERE listing_id = $1 AND buyer_id = $2 AND status IN ('pending','accepted')`, [listingId, userId])).rowCount) {
      throw new HttpError(409, 'Vous avez déjà une offre en cours sur cette annonce.');
    }
    let give = {};
    if (kind === 'buy') {
      if (listing.price_cents == null) throw new HttpError(400, 'Cette annonce n\'est proposée qu\'à l\'échange.');
    } else {
      if (!listing.accepts_trade) throw new HttpError(400, 'Cette annonce n\'accepte pas les échanges.');
      const h = await c.query('SELECT set_id, name, image FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, giveLang, giveCardId]);
      if (!h.rowCount) throw new HttpError(409, 'La carte que vous proposez n\'est pas dans votre collection.');
      give = { lang: giveLang, id: giveCardId, set: h.rows[0].set_id, name: h.rows[0].name, image: h.rows[0].image };
    }
    const r = await c.query(
      `INSERT INTO offers(listing_id, buyer_id, seller_id, kind, price_cents, give_lang, give_card_id, give_set_id, give_card_name, give_image, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [listingId, userId, listing.user_id, kind, kind === 'buy' ? listing.price_cents : null, give.lang ?? null, give.id ?? null, give.set ?? null, give.name ?? null, give.image ?? null, note || null]
    );
    return r.rows[0].id;
  });
}

async function takeOne(c, userId, lang, cardId, checkCommitted) {
  const h = await c.query('SELECT qty FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3 FOR UPDATE', [userId, lang, cardId]);
  if (!h.rowCount) throw new HttpError(409, 'Une des cartes n\'est plus dans la collection de son propriétaire : l\'échange ne peut pas être finalisé.');
  const q = h.rows[0].qty;
  if (checkCommitted) {
    const committed = Number((await c.query(`SELECT COALESCE(SUM(qty), 0) AS n FROM listings WHERE user_id = $1 AND lang = $2 AND card_id = $3 AND status = 'active'`, [userId, lang, cardId])).rows[0].n);
    if (q - 1 < committed) throw new HttpError(409, 'Cette carte est engagée dans une annonce : retirez l\'annonce avant de finaliser.');
  }
  if (q === 1) await c.query('DELETE FROM holdings WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId]);
  else await c.query('UPDATE holdings SET qty = qty - 1 WHERE user_id = $1 AND lang = $2 AND card_id = $3', [userId, lang, cardId]);
}
async function giveOne(c, userId, { lang, cardId, setId, name, image }) {
  const s = await c.query('SELECT name FROM sets WHERE lang = $1 AND set_id = $2', [lang, setId]);
  await ensureSetAlbum(c, userId, lang, setId, s.rows[0]?.name || setId);
  await c.query(
    `INSERT INTO holdings(user_id, lang, card_id, set_id, name, image, qty) VALUES ($1,$2,$3,$4,$5,$6,1)
     ON CONFLICT (user_id, lang, card_id) DO UPDATE SET qty = LEAST(999, holdings.qty + 1)`,
    [userId, lang, cardId, setId, name, image]
  );
}

/** Transfère les cartes quand les deux parties ont confirmé. */
async function completeOffer(c, o) {
  await c.query(`UPDATE listings SET qty = qty - 1, status = CASE WHEN qty - 1 <= 0 THEN 'closed' ELSE status END WHERE id = $1`, [o.listing_id]);
  await takeOne(c, o.seller_id, o.l_lang, o.l_card_id, true);
  await giveOne(c, o.buyer_id, { lang: o.l_lang, cardId: o.l_card_id, setId: o.l_set_id, name: o.l_card_name, image: o.l_image });
  if (o.kind === 'trade') {
    await takeOne(c, o.buyer_id, o.give_lang, o.give_card_id, true);
    await giveOne(c, o.seller_id, { lang: o.give_lang, cardId: o.give_card_id, setId: o.give_set_id, name: o.give_card_name, image: o.give_image });
  }
  await c.query(`UPDATE offers SET status = 'cancelled', updated_at = now() WHERE listing_id = $1 AND status = 'pending' AND (SELECT qty FROM listings WHERE id = $1) <= 0`, [o.listing_id]);
}

export async function respondOffer(userId, offerId, action) {
  return tx(async (c) => {
    const r = await c.query(
      `SELECT o.*, l.qty AS l_qty, l.status AS l_status, l.lang AS l_lang, l.card_id AS l_card_id, l.set_id AS l_set_id, l.card_name AS l_card_name, l.image AS l_image
       FROM offers o JOIN listings l ON l.id = o.listing_id WHERE o.id = $1 FOR UPDATE OF o, l`, [offerId]
    ).catch((e) => { if (e.code === '22P02') return { rowCount: 0, rows: [] }; throw e; });
    const o = r.rows[0];
    if (!o || (o.buyer_id !== userId && o.seller_id !== userId)) throw new HttpError(404, 'Offre introuvable.');
    const isSeller = o.seller_id === userId;
    const need = (cond, msg) => { if (!cond) throw new HttpError(409, msg); };
    let status = o.status, bc = o.buyer_confirmed, sc = o.seller_confirmed;
    if (action === 'accept') {
      need(isSeller && o.status === 'pending', 'Seul le vendeur peut accepter une offre en attente.');
      need(o.l_status === 'active', 'L\'annonce n\'est plus active.');
      const taken = Number((await c.query(`SELECT count(*) AS n FROM offers WHERE listing_id = $1 AND status = 'accepted'`, [o.listing_id])).rows[0].n);
      need(taken < o.l_qty, 'Vous avez déjà accepté autant d\'offres que d\'exemplaires disponibles.');
      status = 'accepted';
    } else if (action === 'decline') {
      need(isSeller && o.status === 'pending', 'Seul le vendeur peut refuser une offre en attente.');
      status = 'declined';
    } else if (action === 'cancel') {
      need((!isSeller && ['pending', 'accepted'].includes(o.status)) || (isSeller && o.status === 'accepted'), 'Cette offre ne peut plus être annulée.');
      status = 'cancelled';
    } else if (action === 'confirm') {
      need(o.status === 'accepted', 'L\'offre doit d\'abord être acceptée.');
      if (isSeller) sc = true; else bc = true;
      if (bc && sc) { await completeOffer(c, o); status = 'completed'; }
    } else throw new HttpError(400, 'Action invalide.');
    await c.query('UPDATE offers SET status = $2, buyer_confirmed = $3, seller_confirmed = $4, updated_at = now() WHERE id = $1', [offerId, status, bc, sc]);
    return { status, buyerConfirmed: bc, sellerConfirmed: sc };
  });
}

const OFFER_COLS = `o.id, o.kind, o.status, o.price_cents, o.give_lang, o.give_card_id, o.give_card_name, o.give_image, o.note,
  o.buyer_confirmed, o.seller_confirmed, o.updated_at, o.buyer_id, o.seller_id, (o.buyer_id = $1) AS i_am_buyer,
  l.card_name, l.image, l.lang, l.card_id, l.condition, ub.display_name AS buyer_name, us.display_name AS seller_name`;
const OFFER_JOIN = `FROM offers o JOIN listings l ON l.id = o.listing_id JOIN users ub ON ub.id = o.buyer_id JOIN users us ON us.id = o.seller_id`;

export async function listOffers(userId) {
  return (await query(`SELECT ${OFFER_COLS} ${OFFER_JOIN} WHERE o.buyer_id = $1 OR o.seller_id = $1 ORDER BY o.updated_at DESC LIMIT 100`, [userId])).rows;
}
export async function getOffer(userId, offerId) {
  const r = await uuidQuery(`SELECT ${OFFER_COLS} ${OFFER_JOIN} WHERE o.id = $2 AND (o.buyer_id = $1 OR o.seller_id = $1)`, [userId, offerId]);
  if (!r.rowCount) return null;
  const m = await query(`SELECT m.id, m.body, m.created_at, m.sender_id, u.display_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.offer_id = $1 ORDER BY m.id`, [offerId]);
  return { ...r.rows[0], messages: m.rows };
}
export async function addMessage(userId, offerId, body) {
  const text = String(body || '').trim();
  if (text.length < 1 || text.length > 1000) throw new HttpError(400, 'Message : 1 à 1000 caractères.');
  await rateLimit(`msg:${userId}`, 30, 600);
  const r = await uuidQuery('SELECT 1 FROM offers WHERE id = $2 AND (buyer_id = $1 OR seller_id = $1)', [userId, offerId]);
  if (!r.rowCount) throw new HttpError(404, 'Offre introuvable.');
  await query('INSERT INTO messages(offer_id, sender_id, body) VALUES ($1,$2,$3)', [offerId, userId, text]);
}
export async function pendingForMe(userId) {
  return Number((await query(`SELECT count(*) AS n FROM offers WHERE seller_id = $1 AND status = 'pending'`, [userId])).rows[0].n);
}

/** Pour une série : par carte, nombre d'annonces des autres et meilleur prix (affiché sur les cartes manquantes). */
export async function availabilityForSet(userId, lang, setId) {
  const r = await query(
    `SELECT card_id, count(*)::int AS n, min(price_cents) AS best FROM listings
     WHERE status = 'active' AND lang = $1 AND set_id = $2 AND user_id <> $3 GROUP BY card_id`, [lang, setId, userId]);
  return Object.fromEntries(r.rows.map((x) => [x.card_id, { n: x.n, best: x.best }]));
}
