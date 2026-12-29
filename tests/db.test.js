// Tests d'intégration sur une vraie base PostgreSQL. Lancer avec :
//   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/base npm test
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const URL = process.env.TEST_DATABASE_URL;
const skip = !URL && 'TEST_DATABASE_URL absente : tests PostgreSQL ignorés';
const OUTBOX = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mail-')), 'outbox.jsonl');
if (URL) { process.env.DATABASE_URL = URL; process.env.MAIL_OUTBOX_FILE = OUTBOX; }

const { query, tx, closeDb } = await import('../lib/db.js');
const A = await import('../lib/auth.js');
const C = await import('../lib/collection.js');
const M = await import('../lib/market.js');

const mails = () => (fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const tokenFrom = (mail) => mail.text.match(/token=([\w-]+)/)[1];
const rejects = (p, status, re) => assert.rejects(p, (e) => { assert.equal(e.status, status, e.message); if (re) assert.match(e.message, re); return true; });

const SET = { lang: 'fr', setId: 'sv1', name: 'Écarlate et Violet', total: 5, official: 4, releaseDate: '2023-03-31', cardIds: ['sv1-1', 'sv1-2', 'sv1-3', 'sv1-4', 'sv1-5'] };
const SET2 = { lang: 'fr', setId: 'sv2', name: 'Évolutions à Paldea', total: 3, releaseDate: '2023-06-09', cardIds: ['sv2-1', 'sv2-2', 'sv2-3'] };
const card = (id, setId = 'sv1', setName = SET.name, lang = 'fr') => ({ lang, id, setId, setName, name: `Carte ${id}`, image: `http://img/${id}` });

let alice, bob, carol;
before(async () => {
  if (skip) return;
  await query('TRUNCATE users, sets, set_cards, rate_limits CASCADE');
  await tx(async (c) => { await C.upsertSet(c, SET); await C.upsertSet(c, SET2); });
  const mk = async (name) => { const { id } = await A.register({ email: `${name}@ex.fr`, password: 'motdepasse-solide', displayName: name }, `ip-${name}`); await A.verifyEmail(tokenFrom(mails().findLast((m) => m.to === `${name}@ex.fr`))); return id; };
  alice = await mk('alice'); bob = await mk('bob'); carol = await mk('carol');
});
after(async () => { if (!skip) await closeDb(); });

test('validation des identifiants', { skip }, () => {
  const ok = { email: 'a@b.fr', password: '1234567890', displayName: 'abc' };
  assert.equal(A.validateCredentials(ok), null);
  assert.match(A.validateCredentials({ ...ok, email: 'pas-un-mail' }), /e-mail/);
  assert.match(A.validateCredentials({ ...ok, password: 'court' }), /10 caractères/);
  assert.match(A.validateCredentials({ ...ok, password: 'é'.repeat(40) }), /trop long/);
  assert.match(A.validateCredentials({ ...ok, displayName: 'a b' }), /Pseudo/);
  assert.match(A.validateCredentials({ ...ok, displayName: 'ab' }), /Pseudo/);
});

test('inscription : doublons, e-mail de confirmation, mot de passe jamais en clair', { skip }, async () => {
  await rejects(A.register({ email: 'ALICE@ex.fr', password: 'motdepasse-solide', displayName: 'autre' }, 'ip-x'), 409);
  await rejects(A.register({ email: 'new@ex.fr', password: 'motdepasse-solide', displayName: 'Alice' }, 'ip-x'), 409);
  const u = (await query('SELECT password_hash, email_verified_at FROM users WHERE id = $1', [alice])).rows[0];
  assert.match(u.password_hash, /^\$2[aby]\$/); assert.ok(u.email_verified_at);
  assert.ok(mails().some((m) => m.to === 'alice@ex.fr' && /verification\?token=/.test(m.text)));
});

test('connexion, session, déconnexion, limitation des tentatives', { skip }, async () => {
  assert.equal(await A.login({ email: ' Alice@EX.fr ', password: 'motdepasse-solide' }, 'ip-l'), alice);
  await rejects(A.login({ email: 'alice@ex.fr', password: 'mauvais-mot-de-passe' }, 'ip-l'), 401, /incorrect/);
  await rejects(A.login({ email: 'inconnu@ex.fr', password: 'motdepasse-solide' }, 'ip-l'), 401, /incorrect/); // même message : pas d'énumération
  const { token } = await A.createSession(alice);
  assert.equal((await A.userFromSession(token)).displayName, 'alice');
  assert.equal(await A.userFromSession('x'.repeat(43)), null);
  assert.equal(await A.userFromSession(undefined), null);
  assert.ok(!(await query('SELECT token_hash FROM sessions')).rows.some((r) => r.token_hash === token), 'le jeton n\'est stocké que haché');
  await A.destroySession(token);
  assert.equal(await A.userFromSession(token), null);
  for (let i = 0; i < 8; i++) await A.login({ email: 'alice@ex.fr', password: 'faux-faux-faux' }, `ip-${i}`).catch(() => {});
  await rejects(A.login({ email: 'alice@ex.fr', password: 'motdepasse-solide' }, 'ip-z'), 429);
  await query('TRUNCATE rate_limits');
});

test('session expirée refusée ; confirmation d\'e-mail à usage unique', { skip }, async () => {
  const { token } = await A.createSession(bob);
  await query(`UPDATE sessions SET expires_at = now() - interval '1 minute'`);
  assert.equal(await A.userFromSession(token), null);
  const { id, mailSent } = await A.register({ email: 'dan@ex.fr', password: 'motdepasse-solide', displayName: 'dan' }, 'ip-dan');
  assert.equal(mailSent, true);
  assert.equal((await query('SELECT email_verified_at FROM users WHERE id = $1', [id])).rows[0].email_verified_at, null);
  const t = tokenFrom(mails().findLast((m) => m.to === 'dan@ex.fr'));
  await A.verifyEmail(t);
  await rejects(A.verifyEmail(t), 400);
  await rejects(A.verifyEmail('bidon'), 400);
});

test('mot de passe oublié : réponse neutre, lien à usage unique, sessions révoquées', { skip }, async () => {
  const before = mails().length;
  await A.forgotPassword('inconnu@ex.fr', 'ip-f');
  assert.equal(mails().length, before, 'aucun mail pour un compte inexistant, sans erreur visible');
  await A.forgotPassword('bob@ex.fr', 'ip-f');
  const t = tokenFrom(mails().at(-1));
  const { token } = await A.createSession(bob);
  await rejects(A.resetPassword(t, 'court'), 400);
  await A.resetPassword(t, 'nouveau-mot-de-passe');
  assert.equal(await A.userFromSession(token), null);
  assert.equal(await A.login({ email: 'bob@ex.fr', password: 'nouveau-mot-de-passe' }, 'ip-f2'), bob);
  await rejects(A.login({ email: 'bob@ex.fr', password: 'motdepasse-solide' }, 'ip-f2'), 401);
  await rejects(A.resetPassword(t, 'encore-un-autre-mdp'), 400);
});

test('albums de série automatiques, nommés d\'après la série, avec jauge', { skip }, async () => {
  assert.deepEqual(await C.listAlbums(alice), []);
  const r1 = await C.addCard(alice, card('sv1-1'));
  assert.equal(r1.qty, 1); assert.equal(r1.album.name, 'Écarlate et Violet');
  await C.addCard(alice, card('sv1-1'));                        // doublon : quantité 2, jauge inchangée
  await C.addCard(alice, card('sv1-3'));
  await C.addCard(alice, card('sv2-2', 'sv2', SET2.name));
  const albums = await C.listAlbums(alice);
  assert.equal(albums.length, 2);
  const sv1 = albums.find((a) => a.set_id === 'sv1');
  assert.deepEqual([sv1.name, sv1.kind, sv1.owned, sv1.total], ['Écarlate et Violet', 'set', 2, 5]);
  assert.equal(albums.find((a) => a.set_id === 'sv2').owned, 1);
  assert.equal(albums[0].set_id, 'sv2', 'séries les plus récentes d\'abord');
  assert.equal((await query(`SELECT count(*)::int n FROM albums WHERE user_id = $1 AND kind = 'set'`, [alice])).rows[0].n, 2, 'pas de doublon d\'album');
  const detail = await C.getAlbum(alice, sv1.id);
  assert.deepEqual(detail.items.map((i) => [i.card_id, i.qty]), [['sv1-1', 2], ['sv1-3', 1]]);
  assert.equal(await C.getAlbum(bob, sv1.id), null, 'album d\'un autre utilisateur invisible');
  assert.equal(await C.getAlbum(alice, 'pas-un-uuid'), null);
});

test('albums personnalisés : création, ajout, retrait, suppression', { skip }, async () => {
  const album = await C.createCustomAlbum(alice, '  Mes   favorites ');
  assert.equal(album.name, 'Mes favorites');
  await rejects(C.createCustomAlbum(alice, '   '), 400);
  await rejects(C.createCustomAlbum(alice, 'x'.repeat(41)), 400);
  await C.addCard(alice, card('sv1-5'), { albumId: album.id });
  await C.addToCustomAlbum(alice, album.id, 'fr', 'sv1-1');
  await rejects(C.addToCustomAlbum(alice, album.id, 'fr', 'sv1-4'), 409, /collection/);
  await rejects(C.addToCustomAlbum(bob, album.id, 'fr', 'sv1-1'), 404);
  await rejects(C.addCard(bob, card('sv1-2'), { albumId: album.id }), 404);
  let list = await C.listAlbums(alice);
  assert.equal(list.find((a) => a.id === album.id).owned, 2);
  assert.equal(list.find((a) => a.set_id === 'sv1').owned, 3, 'la carte ajoutée à l\'album perso compte aussi dans la série');
  await C.removeFromCustomAlbum(alice, album.id, 'fr', 'sv1-1');
  assert.equal((await C.getAlbum(alice, album.id)).items.length, 1);
  await C.renameCustomAlbum(alice, album.id, 'Coup de cœur');
  await rejects(C.renameCustomAlbum(alice, (await C.listAlbums(alice)).find((a) => a.kind === 'set').id, 'X'), 404);
  await rejects(C.deleteCustomAlbum(alice, (await C.listAlbums(alice)).find((a) => a.kind === 'set').id), 404);
  await C.setQty(alice, 'fr', 'sv1-5', 0);                      // retirer de la collection : disparaît des albums
  assert.equal((await C.getAlbum(alice, album.id)).items.length, 0);
  await C.deleteCustomAlbum(alice, album.id);
  assert.equal(await C.getAlbum(alice, album.id), null);
  assert.equal((await C.listAlbums(alice)).find((a) => a.set_id === 'sv1').owned, 2);
});

test('annonces : contrôle des quantités, prix ou échange obligatoire', { skip }, async () => {
  const base = { lang: 'fr', cardId: 'sv1-1', condition: 'NM', qty: 1, priceCents: 500, refCents: 400 };
  await rejects(M.createListing(alice, { ...base, condition: 'XX' }), 400);
  await rejects(M.createListing(alice, { ...base, priceCents: null, acceptsTrade: false }), 400);
  await rejects(M.createListing(alice, { ...base, cardId: 'sv1-4' }), 409, /collection/);
  await rejects(M.createListing(alice, { ...base, qty: 3 }), 409, /2 exemplaire/);
  await rejects(M.createListing(bob, base), 409);
  const l1 = await M.createListing(alice, base);
  await rejects(M.createListing(alice, { ...base, qty: 2 }), 409, /déjà en annonce/);
  await rejects(C.setQty(alice, 'fr', 'sv1-1', 0), 409, /en vente/);
  await C.setQty(alice, 'fr', 'sv1-1', 1);                       // 1 exemplaire reste disponible pour l'annonce
  await C.setQty(alice, 'fr', 'sv1-1', 2);
  assert.equal((await M.listingsForCard('fr', 'sv1-1')).length, 1);
  assert.equal((await M.myListings(alice))[0].id, l1);
  await rejects(M.cancelListing(bob, l1), 404);
  await M.cancelListing(alice, l1);
  assert.equal((await M.listingsForCard('fr', 'sv1-1')).length, 0);
  await C.setQty(alice, 'fr', 'sv1-1', 1);
  await C.setQty(alice, 'fr', 'sv1-1', 2);
});

test('vente complète : offre, acceptation, double confirmation, transfert des cartes', { skip }, async () => {
  const listing = await M.createListing(alice, { lang: 'fr', cardId: 'sv1-1', condition: 'EX', qty: 1, priceCents: 450, refCents: 500 });
  await rejects(M.createOffer(alice, { listingId: listing, kind: 'buy' }), 400, /propre annonce/);
  await rejects(M.createOffer(bob, { listingId: listing, kind: 'trade', giveLang: 'fr', giveCardId: 'sv1-2' }), 400, /n'accepte pas/);
  await rejects(M.createOffer(bob, { listingId: '00000000-0000-0000-0000-000000000000', kind: 'buy' }), 404);
  await rejects(M.createOffer(bob, { listingId: 'pas-un-uuid', kind: 'buy' }), 404);
  const offer = await M.createOffer(bob, { listingId: listing, kind: 'buy', note: 'Bonjour' });
  await rejects(M.createOffer(bob, { listingId: listing, kind: 'buy' }), 409, /déjà/);
  await rejects(M.respondOffer(bob, offer, 'accept'), 409);          // l'acheteur ne peut pas accepter
  await rejects(M.respondOffer(carol, offer, 'accept'), 404);        // un tiers ne voit pas l'offre
  await rejects(M.respondOffer(alice, offer, 'confirm'), 409, /acceptée/);
  assert.equal((await M.respondOffer(alice, offer, 'accept')).status, 'accepted');
  assert.equal((await M.respondOffer(bob, offer, 'confirm')).status, 'accepted');
  const done = await M.respondOffer(alice, offer, 'confirm');
  assert.equal(done.status, 'completed');
  assert.equal((await query('SELECT qty FROM holdings WHERE user_id = $1 AND card_id = $2', [alice, 'sv1-1'])).rows[0].qty, 1);
  assert.equal((await query('SELECT qty FROM holdings WHERE user_id = $1 AND card_id = $2', [bob, 'sv1-1'])).rows[0].qty, 1);
  const bobAlbums = await C.listAlbums(bob);
  assert.deepEqual([bobAlbums[0].name, bobAlbums[0].owned, bobAlbums[0].total], ['Écarlate et Violet', 1, 5], 'album de série créé automatiquement chez l\'acheteur');
  assert.equal((await M.listingsForCard('fr', 'sv1-1')).length, 0, 'annonce clôturée');
  await rejects(M.respondOffer(bob, offer, 'cancel'), 409);
  const o = await M.getOffer(bob, offer);
  assert.equal(o.status, 'completed'); assert.equal(o.i_am_buyer, true);
  assert.equal(await M.getOffer(carol, offer), null);
});

test('messagerie réservée aux deux parties', { skip }, async () => {
  const [o] = await M.listOffers(bob);
  await M.addMessage(bob, o.id, 'Merci !');
  await M.addMessage(alice, o.id, 'Avec plaisir');
  await rejects(M.addMessage(carol, o.id, 'intrus'), 404);
  await rejects(M.addMessage(bob, o.id, '   '), 400);
  assert.deepEqual((await M.getOffer(alice, o.id)).messages.map((m) => m.display_name), ['bob', 'alice']);
});

test('échange : carte contre carte, annulation, refus, limite d\'acceptations', { skip }, async () => {
  await C.addCard(bob, card('sv1-2')); await C.addCard(bob, card('sv1-2'));
  await C.addCard(alice, card('sv1-3'));                                   // alice a 2 sv1-3 (doublon)
  const l = await M.createListing(bob, { lang: 'fr', cardId: 'sv1-2', condition: 'NM', qty: 1, acceptsTrade: true });
  await rejects(M.createOffer(alice, { listingId: l, kind: 'buy' }), 400, /qu'à l'échange/);
  await rejects(M.createOffer(alice, { listingId: l, kind: 'trade', giveLang: 'fr', giveCardId: 'sv1-4' }), 409, /collection/);
  const o1 = await M.createOffer(alice, { listingId: l, kind: 'trade', giveLang: 'fr', giveCardId: 'sv1-3' });
  const o2 = await M.createOffer(carol, { listingId: l, kind: 'buy' }).catch((e) => e);
  assert.equal(o2.status, 400, 'annonce sans prix : pas d\'achat possible');
  await C.addCard(carol, card('sv1-4')); await C.addCard(carol, card('sv1-4'));
  const o3 = await M.createOffer(carol, { listingId: l, kind: 'trade', giveLang: 'fr', giveCardId: 'sv1-4' });
  assert.equal((await M.respondOffer(bob, o1, 'accept')).status, 'accepted');
  await rejects(M.respondOffer(bob, o3, 'accept'), 409, /autant d'offres/);
  assert.equal((await M.respondOffer(bob, o3, 'decline')).status, 'declined');
  await M.respondOffer(alice, o1, 'confirm'); const r = await M.respondOffer(bob, o1, 'confirm');
  assert.equal(r.status, 'completed');
  const held = async (u, id) => (await query('SELECT qty FROM holdings WHERE user_id = $1 AND card_id = $2', [u, id])).rows[0]?.qty ?? 0;
  assert.deepEqual([await held(alice, 'sv1-2'), await held(alice, 'sv1-3'), await held(bob, 'sv1-2'), await held(bob, 'sv1-3')], [1, 1, 1, 1]);
  const l2 = await M.createListing(bob, { lang: 'fr', cardId: 'sv1-3', condition: 'NM', qty: 1, priceCents: 300 });
  const o4 = await M.createOffer(alice, { listingId: l2, kind: 'buy' });
  await M.respondOffer(alice, o4, 'cancel');
  assert.equal((await M.getOffer(alice, o4)).status, 'cancelled');
  await M.cancelListing(bob, l2);
});

test('échange impossible à finaliser si une carte a disparu : rien n\'est transféré', { skip }, async () => {
  await C.addCard(carol, card('sv2-1', 'sv2', SET2.name));
  const l = await M.createListing(carol, { lang: 'fr', cardId: 'sv2-1', condition: 'NM', qty: 1, priceCents: 200 });
  const o = await M.createOffer(bob, { listingId: l, kind: 'buy' });
  await M.respondOffer(carol, o, 'accept');
  await query('DELETE FROM holdings WHERE user_id = $1 AND card_id = $2', [carol, 'sv2-1']);   // la carte a disparu
  await M.respondOffer(bob, o, 'confirm');
  await rejects(M.respondOffer(carol, o, 'confirm'), 409, /plus dans la collection/);
  assert.equal((await M.getOffer(bob, o)).status, 'accepted');
  assert.equal((await query('SELECT count(*)::int n FROM holdings WHERE user_id = $1 AND card_id = $2', [bob, 'sv2-1'])).rows[0].n, 0);
  await M.cancelListing(carol, l);
});

test('moteur de correspondance : bonnes affaires et échanges à double sens', { skip }, async () => {
  // carol collectionne sv1 et possède sv1-4 en double ; alice a besoin de sv1-4 ; bob vend sv1-5 pas cher
  await C.addCard(bob, card('sv1-5')); await C.addCard(bob, card('sv1-5'));
  const ls = await M.createListing(bob, { lang: 'fr', cardId: 'sv1-5', condition: 'NM', qty: 1, priceCents: 200, refCents: 400, acceptsTrade: true });
  const lc = await M.createListing(carol, { lang: 'fr', cardId: 'sv1-4', condition: 'NM', qty: 1, priceCents: 900, refCents: 400 });
  const deals = await M.matchesForSale(alice);
  assert.deepEqual(deals.map((d) => d.card_id), ['sv1-5', 'sv1-4'], 'plus forte remise sur la valeur Cardmarket en premier');
  assert.ok(deals.every((d) => d.user_id !== alice));
  assert.deepEqual((await M.matchesForSale(bob)).map((d) => d.card_id), ['sv1-4'], 'bob a déjà sv1-5');
  // alice a un double sv1-3 que bob n'a plus ? bob en possède 1 : pas de double chez alice -> on ajoute
  await C.addCard(alice, card('sv1-3'));                                       // alice : 2 x sv1-3
  await C.addCard(alice, card('sv2-3', 'sv2', SET2.name)); await C.addCard(alice, card('sv2-3', 'sv2', SET2.name));
  await C.addCard(bob, card('sv2-1', 'sv2', SET2.name));
  const trades = await M.tradeMatches(alice);
  const withBob = trades.find((t) => t.sellerName === 'bob');
  assert.ok(withBob, 'échange possible avec bob');
  assert.deepEqual(withBob.want.map((w) => w.cardId), ['sv1-5']);
  assert.ok(withBob.give.some((g) => g.cardId === 'sv2-3'), 'alice a un double qui manque à bob (sv2-3)');
  assert.ok(!withBob.give.some((g) => g.cardId === 'sv1-3'), 'sv1-3 : bob l\'a déjà');
  const surplus = await M.mySurplus(alice);
  assert.ok(surplus.some((s) => s.card_id === 'sv2-3' && s.free === 2));
  await M.cancelListing(bob, ls); await M.cancelListing(carol, lc);
});

test('recherche d\'annonces et réputation', { skip }, async () => {
  assert.equal((await M.browseListings({ lang: 'fr', q: '50%_' })).length, 0, 'jokers SQL neutralisés');
  const l = await M.createListing(bob, { lang: 'fr', cardId: 'sv1-5', condition: 'GD', qty: 1, priceCents: 150 });
  const r = await M.browseListings({ lang: 'fr', q: 'sv1-5' });
  assert.equal(r.length, 1); assert.equal(r[0].seller_name, 'bob'); assert.ok(r[0].seller_done >= 2, 'ventes et échanges réussis comptés');
  assert.equal((await M.browseListings({ lang: 'en', q: '' })).length, 0);
  await M.cancelListing(bob, l);
});

test('suppression du compte : tout est effacé, mot de passe exigé', { skip }, async () => {
  await rejects(A.deleteAccount(carol, 'faux'), 403);
  await A.deleteAccount(carol, 'motdepasse-solide');
  for (const t of ['holdings', 'albums', 'listings', 'sessions']) {
    assert.equal((await query(`SELECT count(*)::int n FROM ${t} WHERE user_id = $1`, [carol])).rows[0].n, 0, t);
  }
  assert.equal((await query('SELECT count(*)::int n FROM offers WHERE buyer_id = $1 OR seller_id = $1', [carol])).rows[0].n, 0);
});

test('relevés de prix stockés dans PostgreSQL', { skip }, async () => {
  const S = await import('../lib/store.js');
  assert.equal(S.storeMode(), 'pg');
  await S.putSnapshot('2026-12-18', { 'fr:a-1': { n: 'A', t: 5 }, 'fr:a-2': { n: 'B', t: 6 } });
  await S.putSnapshot('2026-12-18', { 'fr:a-1': { n: 'A', t: 7 } });           // mise à jour d'une clé existante
  await S.putSnapshot('2026-12-08', { 'fr:a-1': { n: 'A', t: 4 } });
  assert.deepEqual(await S.listDays(), ['2026-12-08', '2026-12-18']);
  assert.deepEqual(await S.getSnapshot('2026-12-18'), { 'fr:a-1': { n: 'A', t: 7 }, 'fr:a-2': { n: 'B', t: 6 } });
  assert.deepEqual(await S.getSnapshot('2026-01-01'), {});
  await S.putSnapshot('2027-02-20', { 'fr:a-1': { n: 'A', t: 8 } });           // plus de 45 jours plus tard : purge
  assert.deepEqual(await S.listDays(), ['2027-02-20']);
  await query('TRUNCATE price_snapshots');
});

test('e-mail de confirmation : échec du fournisseur et clé absente remontés, jamais silencieux', { skip }, async () => {
  const realFetch = globalThis.fetch, outbox = process.env.MAIL_OUTBOX_FILE;
  const errors = []; const realErr = console.error; console.error = (...a) => errors.push(a.join(' '));
  try {
    delete process.env.MAIL_OUTBOX_FILE;
    assert.deepEqual(await A.sendVerification({ id: alice, email: 'alice@ex.fr' }), { sent: false, reason: 'not-configured' });
    assert.ok(errors.some((e) => /RESEND_API_KEY absente/.test(e)));
    process.env.RESEND_API_KEY = 're_test';
    globalThis.fetch = async () => ({ ok: false, status: 403, text: async () => '{"message":"You can only send testing emails to your own email address"}' });
    assert.deepEqual(await A.sendVerification({ id: alice, email: 'alice@ex.fr' }), { sent: false, reason: 'provider-error' });
    assert.ok(errors.some((e) => /HTTP 403.*testing emails/.test(e)), 'la raison du refus figure dans les journaux');
    let body; globalThis.fetch = async (url, init) => { body = JSON.parse(init.body); assert.equal(url, 'https://api.resend.com/emails'); return { ok: true, status: 200, text: async () => '{}' }; };
    assert.deepEqual(await A.sendVerification({ id: alice, email: 'alice@ex.fr' }), { sent: true, reason: null });
    assert.deepEqual(body.to, ['alice@ex.fr']); assert.match(body.text, /verification\?token=/);
  } finally { console.error = realErr; globalThis.fetch = realFetch; delete process.env.RESEND_API_KEY; process.env.MAIL_OUTBOX_FILE = outbox; }
});
