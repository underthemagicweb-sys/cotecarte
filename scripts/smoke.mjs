// Test de bout en bout : faux TCGdex + vraie base PostgreSQL + serveur Next de production.
// Usage : DATABASE_URL=postgres://… npm run build && DATABASE_URL=postgres://… npm run smoke
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL requise (base PostgreSQL de test, ses tables seront vidées).'); process.exit(2); }
const MOCK_PORT = 4599, APP_PORT = 4598;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-'));
const STORE_FILE = path.join(TMP, 'store.json'), MAIL_OUTBOX_FILE = path.join(TMP, 'mails.jsonl');

// ---------- faux TCGdex ----------
const hits = [];
const SETREF = { id: 's2', name: 'Série test', cardCount: { total: 36, official: 30 } };
const mk = (lang, id, name, trend, avg7, extra = {}) => ({
  id, localId: id.split('-')[1], name, rarity: 'Rare Holo', image: `http://localhost:${MOCK_PORT}/img/${lang}/${id}`, set: SETREF,
  pricing: trend == null ? { cardmarket: null, tcgplayer: null }
    : { tcgplayer: null, cardmarket: { unit: 'EUR', updated: '2026-12-16T10:00:00.000Z', trend, avg7, avg30: extra.avg30 ?? trend, avg1: trend, low: trend / 2 } },
  ...(extra.variants ? { variants_detailed: extra.variants } : {}),
});
const pika = Array.from({ length: 30 }, (_, i) => mk('fr', `pk-${i}`, `Pika ${String(i).padStart(2, '0')}`, null));
const POCKET = [mk('fr', 'A1-001', 'Pika Pocket', null)];
const CARDS = {
  fr: [mk('fr', 'base1-4', 'Dracaufeu', 300, 285, { avg30: 240, variants: [{ type: 'normal', pricing: { cardmarket: { trend: 280 } } }, { type: 'holo', pricing: { cardmarket: { trend: 300 } } }] }),
       mk('fr', 'base1-58', 'Pikachu', 6.2, 6.1, { avg30: 6 }), mk('fr', 'base1-99', 'SansPrix', null),
       mk('fr', 'sv-1', 'Mew FR', 30, 25), mk('fr', 'sv-2', 'Mewtwo FR', 8, 12), mk('fr', 'sv-3', 'Bon marché', 1, 0.5), ...pika],
  en: [mk('en', 'sv-1', 'Charizard EN', 40, 30)],
  ja: [mk('ja', 'SV2a-006', 'リザードンex', 12, 12)],
};
const SETS = { old: ['2020-01-01', 'base'], s2: ['2026-11-01', 'sv'], A1: ['2026-12-01', 'tcgp'] };
const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('content-type', 'application/json');
  const [, lang, kind, id] = u.pathname.split('/');
  hits.push(u.pathname);
  const list = CARDS[lang];
  const send = (code, body) => { res.statusCode = code; res.end(JSON.stringify(body)); };
  if (!list) return send(404, { status: 404 });
  if (kind === 'series' && id === 'tcgp') return send(200, { id: 'tcgp', sets: [{ id: 'A1' }] });
  if (kind === 'cards' && !id) {
    const n = (u.searchParams.get('name') || '').toLowerCase();
    if (n === 'boom') return send(500, {});
    const all = [...POCKET, ...list].filter((c) => c.name.toLowerCase().includes(n));
    const page = Number(u.searchParams.get('pagination:page') || 1), per = Number(u.searchParams.get('pagination:itemsPerPage') || 1000);
    return send(200, all.slice((page - 1) * per, page * per).map(({ id, localId, name, image }) => ({ id, localId, name, image })));
  }
  if (kind === 'cards') { const c = [...POCKET, ...list].find((x) => x.id === id); return c ? send(200, c) : send(404, {}); }
  if (kind === 'sets' && !id) return send(200, Object.keys(SETS).map((k) => ({ id: k, name: k })));
  if (kind === 'sets' && SETS[id]) {
    const cards = id === 'A1' ? POCKET : id === 's2' ? list : [];
    return send(200, { id, name: 'Série test', releaseDate: SETS[id][0], serie: { id: SETS[id][1] }, cardCount: { total: cards.length }, logo: `http://localhost:${MOCK_PORT}/logo/${id}`, cards: cards.map(({ id, name, localId, image }) => ({ id, name, localId, image })) });
  }
  send(404, {});
});
await new Promise((r) => mock.listen(MOCK_PORT, r));

const env = { ...process.env, TCGDEX_BASE: `http://localhost:${MOCK_PORT}`, STORE_FILE, MAIL_OUTBOX_FILE, APP_URL: `http://localhost:${APP_PORT}` };
delete env.UPSTASH_REDIS_REST_URL; delete env.KV_REST_API_URL;
Object.assign(process.env, { STORE_FILE, MAIL_OUTBOX_FILE });

// ---------- client HTTP avec cookies ----------
const BASE = `http://localhost:${APP_PORT}`;
const mkUser = () => ({ sid: '', lang: 'fr' });
async function call(u, method, p, body, headers = {}) {
  const res = await fetch(BASE + p, {
    method, redirect: 'manual',
    headers: { ...(u ? { cookie: `${u.sid ? `sid=${u.sid}; ` : ''}lang=${u.lang}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const sc = (res.headers.getSetCookie?.() || []).find((c) => c.startsWith('sid='));
  if (u && sc) u.sid = sc.split(';')[0].slice(4);
  const text = (await res.text()).replace(/<!-- -->/g, '');
  let json = null; try { json = JSON.parse(text); } catch { /* page HTML */ }
  return { status: res.status, text, json, location: res.headers.get('location') };
}
const mails = () => (fs.existsSync(MAIL_OUTBOX_FILE) ? fs.readFileSync(MAIL_OUTBOX_FILE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const tokenOf = (to, re) => mails().filter((m) => m.to === to && re.test(m.text)).at(-1)?.text.match(/token=([\w-]+)/)?.[1];

let failed = false, app, logs = '';
const check = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed = true; console.log('  FAIL', name, '\n      ', String(e.message).slice(0, 300).replace(/\n/g, ' ')); if (/__next_error__/.test(String(e.message))) console.log('      journal serveur :', logs.slice(-700)); } };

try {
  // ---------- 0. base propre + relevé de prix ----------
  const { query, closeDb } = await import('../lib/db.js');
  await query('TRUNCATE users, sets, set_cards, rate_limits CASCADE');
  await closeDb();
  const { putSnapshot, listDays } = await import('../lib/store.js');
  const old = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
  await putSnapshot(old, { 'fr:sv-1': { n: 'Mew FR', t: 20 }, 'fr:sv-2': { n: 'Mewtwo FR', t: 16 }, 'fr:base1-4': { n: 'Dracaufeu', t: 250 }, 'fr:sv-3': { n: 'Bon marché', t: 0.5 }, 'en:sv-1': { n: 'Charizard EN', t: 20 } });
  const snap = await new Promise((resolve) => {
    const c = spawn('node', ['scripts/snapshot.mjs'], { env }); let out = '';
    c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (status) => resolve({ status, out }));
  });
  await check('script de relevé (hors TCG Pocket)', async () => {
    assert.equal(snap.status, 0, snap.out); assert.match(snap.out, /7 cartes avec prix, 0 échecs/);
    assert.ok(!hits.includes('/fr/sets/A1')); assert.equal((await listDays()).length, 2);
  });

  fs.rmSync('.next/cache', { recursive: true, force: true });
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(APP_PORT)], { env, stdio: 'pipe' });
  app.stdout.on('data', (d) => (logs += d)); app.stderr.on('data', (d) => (logs += d));
  let up = false;
  for (let i = 0; i < 60 && !up; i++) { try { up = (await fetch(BASE + '/connexion')).ok; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  assert.ok(up, 'le serveur Next ne démarre pas\n' + logs);

  // ---------- 1. compte obligatoire ----------
  await check('sans compte : pages privées redirigées, API refusées, pages publiques ouvertes', async () => {
    const r = await call(null, 'GET', '/'); assert.equal(r.status, 307); assert.match(r.location, /\/connexion/);
    const m = await call(null, 'GET', '/marche'); assert.equal(m.status, 307); assert.match(m.location, /next=%2Fmarche/);
    assert.equal((await call(null, 'POST', '/api/collection', { id: 'sv-1', lang: 'fr' })).status, 401);
    assert.equal((await call(null, 'GET', '/api/search?q=mew&lang=fr')).status, 401);
    for (const p of ['/connexion', '/inscription', '/mot-de-passe-oublie', '/legal']) assert.equal((await call(null, 'GET', p)).status, 200, p);
  });

  // ---------- 2. inscription / connexion ----------
  const alice = mkUser(), bob = mkUser();
  await check('inscription : validation, doublons, cookie de session HttpOnly, e-mail de confirmation', async () => {
    const bad = await call(alice, 'POST', '/api/auth/register', { email: 'alice@ex.fr', password: 'court', displayName: 'alice' }); assert.equal(bad.status, 400);
    const raw = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'alice@ex.fr', password: 'motdepasse-solide', displayName: 'alice' }) });
    assert.equal(raw.status, 200); assert.equal((await raw.clone().json()).mailSent, true);
    const sc = raw.headers.getSetCookie().find((c) => c.startsWith('sid=')); assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=lax/i);
    alice.sid = sc.split(';')[0].slice(4);
    assert.equal((await call(null, 'POST', '/api/auth/register', { email: 'ALICE@ex.fr', password: 'motdepasse-solide', displayName: 'autre' })).status, 409);
    assert.ok(tokenOf('alice@ex.fr', /verification/));
  });
  await check('connexion : mauvais mot de passe 401, bon mot de passe 200', async () => {
    assert.equal((await call(null, 'POST', '/api/auth/login', { email: 'alice@ex.fr', password: 'mauvais-mot-de-passe' })).status, 401);
    const u = mkUser(); assert.equal((await call(u, 'POST', '/api/auth/login', { email: 'alice@ex.fr', password: 'motdepasse-solide' })).status, 200); assert.ok(u.sid);
  });
  await check('protection CSRF : écriture depuis un autre site refusée', async () => {
    const r = await call(alice, 'POST', '/api/albums', { name: 'X' }, { origin: 'https://evil.example' }); assert.equal(r.status, 403);
  });

  // ---------- 3. recherche, classements (connecté) ----------
  await check('accueil connecté : drapeaux, navigation, classements', async () => {
    const h = (await call(alice, 'GET', '/')).text;
    assert.match(h, /Mes albums/); assert.equal((h.match(/class="flagbtn/g) || []).length, 8);
    assert.match(h, /Plus fortes hausses/); assert.match(h, /Achat recommandé/); assert.ok(h.indexOf('Mew FR') < h.indexOf('Dracaufeu'));
    assert.doesNotMatch(h, /Bon marché/);
    const en = (await call({ ...alice, lang: 'en' }, 'GET', '/')).text; assert.match(en, /Charizard EN/); assert.doesNotMatch(en, /Mewtwo FR/);
  });
  await check('recherche : pagination, exclusion Pocket, langues, erreurs', async () => {
    const p1 = (await call(alice, 'GET', '/api/search?q=pika&lang=fr')).json; assert.equal(p1.cards.length, 23); assert.equal(p1.hasMore, true);
    assert.ok(!p1.cards.some((c) => c.id === 'A1-001'));
    assert.equal((await call(alice, 'GET', '/api/search?q=pika&lang=fr&page=2')).json.hasMore, false);
    assert.equal((await call(alice, 'GET', '/api/search?q=リザ&lang=ja')).json.cards[0].id, 'SV2a-006');
    assert.equal((await call(alice, 'GET', '/api/search?q=mew')).status, 400);
    assert.equal((await call(alice, 'GET', '/api/search?q=boom&lang=fr')).status, 502);
  });

  // ---------- 4. collection et albums ----------
  let setAlbumId, customId;
  await check('ajout à la collection : album créé automatiquement, nommé d\'après la série, avec jauge', async () => {
    const a1 = await call(alice, 'POST', '/api/collection', { id: 'sv-1', lang: 'fr' });
    assert.equal(a1.status, 200); assert.equal(a1.json.qty, 1); assert.equal(a1.json.album.name, 'Série test');
    assert.equal((await call(alice, 'POST', '/api/collection', { id: 'sv-1', lang: 'fr' })).json.qty, 2);
    assert.equal((await call(alice, 'POST', '/api/collection', { id: 'sv-2', lang: 'fr' })).status, 200);
    assert.equal((await call(alice, 'POST', '/api/collection', { id: 'zzz-9', lang: 'fr' })).status, 404);
    assert.equal((await call(alice, 'POST', '/api/collection', { id: 'sv-1', lang: 'xx' })).status, 400);
    const page = (await call(alice, 'GET', '/albums')).text;
    assert.match(page, /Série test/); assert.match(page, /<strong>2<\/strong> \/ 36 cartes/); assert.match(page, /aria-valuenow="2"/);
    assert.ok(page.includes(`src="http://localhost:${MOCK_PORT}/logo/s2.webp"`), 'miniature (logo) de la série sur la couverture de l\'album');
    setAlbumId = page.match(/href="\/albums\/([0-9a-f-]{36})"/)[1];
  });
  await check('page d\'un album de série : cartes possédées et manquantes', async () => {
    const h = (await call(alice, 'GET', `/albums/${setAlbumId}`)).text;
    assert.match(h, /Mew FR/); assert.match(h, /Mewtwo FR/); assert.match(h, /34 carte\(s\) manquante\(s\)/); assert.match(h, /Manquante/);
    assert.equal((await call(alice, 'GET', '/albums/00000000-0000-0000-0000-000000000000')).status, 404);
    assert.equal((await call(alice, 'GET', '/albums/pas-un-uuid')).status, 404);
  });
  await check('album personnalisé : création, ajout, nom choisi, renommage, suppression', async () => {
    assert.equal((await call(alice, 'POST', '/api/albums', { name: '   ' })).status, 400);
    customId = (await call(alice, 'POST', '/api/albums', { name: 'Mes favorites' })).json.id;
    assert.equal((await call(alice, 'POST', '/api/collection', { id: 'sv-2', lang: 'fr', albumId: customId })).status, 200);
    let h = (await call(alice, 'GET', '/albums')).text; assert.match(h, /Mes favorites/);
    h = (await call(alice, 'GET', `/albums/${customId}`)).text; assert.match(h, /Album personnalisé/); assert.match(h, /Mewtwo FR/);
    assert.equal((await call(alice, 'PATCH', `/api/albums/${customId}`, { name: 'Coup de cœur' })).status, 200);
    assert.equal((await call(alice, 'PATCH', `/api/albums/${setAlbumId}`, { name: 'X' })).status, 404);
    assert.equal((await call(alice, 'DELETE', `/api/albums/${setAlbumId}`)).status, 404);
    assert.equal((await call(alice, 'POST', `/api/albums/${customId}/items`, { id: 'sv-1', lang: 'fr' })).status, 200);
    assert.equal((await call(alice, 'DELETE', `/api/albums/${customId}/items`, { id: 'sv-1', lang: 'fr' })).status, 200);
  });
  await check('interface : bandeau de confirmation, premiers pas, navigation, renvoi de l\'e-mail', async () => {
    const h = (await call(alice, 'GET', '/')).text;
    assert.match(h, /Renvoyer l’e-mail/); assert.match(h, /Premiers pas/); assert.match(h, /aria-current="page"/);
    assert.match(h, /Confirmer votre adresse e-mail/);
    const before = mails().filter((m) => m.to === 'alice@ex.fr').length;
    assert.equal((await call(alice, 'POST', '/api/auth/resend')).status, 200);
    assert.equal(mails().filter((m) => m.to === 'alice@ex.fr').length, before + 1);
    assert.equal((await call(null, 'POST', '/api/auth/resend')).status, 401);
  });
  await check('fiche carte : quantité possédée, variantes, annonces, langue d\'un lien partagé', async () => {
    const h = (await call(alice, 'GET', '/card/sv-1')).text;
    assert.match(h, /Comprendre les états des cartes/); assert.match(h, /Comment lire ce verdict/);
    assert.match(h, /Ajouter un exemplaire/); assert.match(h, /Annonces de collectionneurs \(0\)/); assert.match(h, /Mes albums/);
    assert.match((await call(alice, 'GET', '/card/base1-4')).text, /Prix par variante/);
    assert.equal((await call(alice, 'GET', '/card/sv-1', undefined)).status, 200);
    assert.match((await call(alice, 'GET', '/card/SV2a-006?lang=ja')).text, /リザードンex/);
    assert.equal((await call(alice, 'GET', '/card/sv-1?lang=ja')).status, 404);
  });

  // ---------- 5. marché : e-mail confirmé obligatoire ----------
  let listingId, offerId;
  await check('annonce : refusée tant que l\'e-mail n\'est pas confirmé, puis publiée', async () => {
    const body = { id: 'sv-1', lang: 'fr', condition: 'NM', qty: 1, price: '4,50', acceptsTrade: true, note: 'Envoi suivi' };
    const r = await call(alice, 'POST', '/api/listings', body); assert.equal(r.status, 403); assert.match(r.json.error, /e-mail/);
    assert.equal((await call(null, 'POST', '/api/auth/verify', { token: 'bidon' })).status, 400);
    assert.equal((await call(null, 'POST', '/api/auth/verify', { token: tokenOf('alice@ex.fr', /verification/) })).status, 200);
    assert.equal((await call(alice, 'POST', '/api/listings', { ...body, qty: 3 })).status, 409);       // 2 exemplaires seulement
    assert.equal((await call(alice, 'POST', '/api/listings', { ...body, price: '', acceptsTrade: false })).status, 400);
    assert.equal((await call(alice, 'POST', '/api/listings', { ...body, price: 'abc' })).status, 400);
    const ok = await call(alice, 'POST', '/api/listings', body); assert.equal(ok.status, 200); listingId = ok.json.id;
    assert.equal((await call(alice, 'PATCH', '/api/collection', { id: 'sv-1', lang: 'fr', qty: 0 })).status, 409);
  });
  await check('second membre : correspondance avec les cartes manquantes de ses albums', async () => {
    assert.equal((await call(bob, 'POST', '/api/auth/register', { email: 'bob@ex.fr', password: 'motdepasse-solide', displayName: 'bob' })).status, 200);
    await call(null, 'POST', '/api/auth/verify', { token: tokenOf('bob@ex.fr', /verification/) });
    assert.equal((await call(bob, 'POST', '/api/collection', { id: 'sv-2', lang: 'fr' })).status, 200);
    const m = (await call(bob, 'GET', '/marche')).text;
    assert.match(m, /Pour compléter vos albums/); assert.match(m, /Mew FR/); assert.match(m, /4,50/); assert.match(m, /alice/);
    const c = (await call(bob, 'GET', '/card/sv-1')).text; assert.match(c, /Annonces de collectionneurs \(1\)/); assert.match(c, /Répondre à l/);
    const own = (await call(alice, 'GET', '/marche')).text; assert.match(own, /Mes annonces/); assert.match(own, /Mew FR/);
  });
  await check('offre d\'achat : droits de chacun, acceptation, double confirmation, transfert', async () => {
    assert.equal((await call(alice, 'POST', '/api/offers', { listingId, kind: 'buy' })).status, 400);        // sa propre annonce
    const o = await call(bob, 'POST', '/api/offers', { listingId, kind: 'buy', note: 'Bonjour' }); assert.equal(o.status, 200); offerId = o.json.id;
    assert.equal((await call(bob, 'POST', '/api/offers', { listingId, kind: 'buy' })).status, 409);           // doublon
    assert.match((await call(alice, 'GET', '/offres')).text, /à traiter/);
    assert.equal((await call(bob, 'PATCH', `/api/offers/${offerId}`, { action: 'accept' })).status, 409);
    assert.equal((await call(alice, 'PATCH', `/api/offers/${offerId}`, { action: 'accept' })).json.status, 'accepted');
    assert.equal((await call(bob, 'PATCH', `/api/offers/${offerId}`, { action: 'confirm' })).json.status, 'accepted');
    assert.equal((await call(alice, 'PATCH', `/api/offers/${offerId}`, { action: 'confirm' })).json.status, 'completed');
    const b = (await call(bob, 'GET', '/albums')).text; assert.match(b, /<strong>2<\/strong> \/ 36 cartes/);   // bob possède maintenant sv-1 et sv-2
    const a = (await call(alice, 'GET', '/albums')).text; assert.match(a, /<strong>2<\/strong> \/ 36 cartes/);   // alice garde 1 sv-1 + sv-2
    assert.equal((await call(alice, 'PATCH', '/api/collection', { id: 'sv-1', lang: 'fr', qty: 0 })).status, 200);
  });
  await check('messagerie : visible des deux parties, pas des autres', async () => {
    assert.equal((await call(bob, 'POST', `/api/offers/${offerId}/messages`, { body: 'Merci, bien reçu !' })).status, 200);
    assert.equal((await call(bob, 'POST', `/api/offers/${offerId}/messages`, { body: '' })).status, 400);
    const h = (await call(alice, 'GET', `/offres/${offerId}`)).text; assert.match(h, /Merci, bien reçu/); assert.match(h, /Terminée/);
    const carol = mkUser(); await call(carol, 'POST', '/api/auth/register', { email: 'carol@ex.fr', password: 'motdepasse-solide', displayName: 'carol' });
    assert.equal((await call(carol, 'GET', `/offres/${offerId}`)).status, 404);
    assert.equal((await call(carol, 'GET', `/albums/${setAlbumId}`)).status, 404);
    assert.equal((await call(carol, 'POST', `/api/offers/${offerId}/messages`, { body: 'intrus' })).status, 403);   // e-mail non confirmé
  });

  // ---------- 6. mot de passe, déconnexion, suppression ----------
  await check('mot de passe oublié puis réinitialisation ; anciennes sessions révoquées', async () => {
    assert.equal((await call(null, 'POST', '/api/auth/forgot', { email: 'inconnu@ex.fr' })).status, 200);
    assert.equal((await call(null, 'POST', '/api/auth/forgot', { email: 'bob@ex.fr' })).status, 200);
    const t = tokenOf('bob@ex.fr', /reinitialiser/); assert.ok(t);
    assert.equal((await call(null, 'POST', '/api/auth/reset', { token: t, password: 'court' })).status, 400);
    assert.equal((await call(null, 'POST', '/api/auth/reset', { token: t, password: 'nouveau-mot-de-passe' })).status, 200);
    assert.equal((await call(null, 'POST', '/api/auth/reset', { token: t, password: 'encore-un-autre-mdp' })).status, 400);
    assert.equal((await call(bob, 'GET', '/albums')).status, 307, 'ancienne session invalide');
    assert.equal((await call(bob, 'POST', '/api/auth/login', { email: 'bob@ex.fr', password: 'nouveau-mot-de-passe' })).status, 200);
  });
  await check('déconnexion et suppression de compte', async () => {
    const old = alice.sid;
    assert.equal((await call(alice, 'POST', '/api/auth/logout')).status, 200);
    assert.equal((await call({ sid: old, lang: 'fr' }, 'GET', '/albums')).status, 307);
    assert.equal((await call(bob, 'DELETE', '/api/account', { password: 'faux' })).status, 403);
    assert.equal((await call(bob, 'DELETE', '/api/account', { password: 'nouveau-mot-de-passe' })).status, 200);
    assert.equal((await call(bob, 'POST', '/api/auth/login', { email: 'bob@ex.fr', password: 'nouveau-mot-de-passe' })).status, 401);
  });
} catch (e) {
  failed = true; console.log('  FAIL', e.message);
} finally {
  app?.kill(); mock.close();
}
console.log(failed ? '\nÉCHEC' : '\nTous les tests de bout en bout passent.');
process.exit(failed ? 1 : 0);
