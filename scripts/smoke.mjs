// Test de bout en bout : faux serveur TCGdex multilingue + script de relevé + serveur Next de production.
// Usage : npm run build && npm run smoke
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const MOCK_PORT = 4599, APP_PORT = 4598;
const STORE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-')), 'store.json');
const hits = [];
const mk = (lang, id, name, trend, avg7, extra = {}) => ({
  id, localId: id.split('-')[1], name, rarity: 'Rare Holo', image: `http://localhost:${MOCK_PORT}/img/${lang}/${id}`,
  set: { name: 'Série test' },
  pricing: trend == null
    ? { cardmarket: null, tcgplayer: null }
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
  if (!list) return send(404, { type: 'https://tcgdex.dev/errors/language-invalid', status: 404 });
  if (kind === 'series' && id === 'tcgp') return send(200, { id: 'tcgp', name: 'Pocket', sets: [{ id: 'A1' }] });
  if (kind === 'cards' && !id) {
    const n = (u.searchParams.get('name') || '').toLowerCase();
    if (n === 'boom') return send(500, {});
    const all = [...POCKET, ...list].filter((c) => c.name.toLowerCase().includes(n));
    const page = Number(u.searchParams.get('pagination:page') || 1), per = Number(u.searchParams.get('pagination:itemsPerPage') || 1000);
    return send(200, all.slice((page - 1) * per, page * per).map(({ id, localId, name, image }) => ({ id, localId, name, image })));
  }
  if (kind === 'cards') { const c = [...POCKET, ...list].find((x) => x.id === id); return c ? send(200, c) : send(404, { error: 'Endpoint or id not found' }); }
  if (kind === 'sets' && !id) return send(200, Object.keys(SETS).map((k) => ({ id: k, name: k })));
  if (kind === 'sets' && SETS[id]) {
    const cards = id === 'A1' ? POCKET : id === 's2' ? list : [];
    return send(200, { id, name: 'Série test', releaseDate: SETS[id][0], serie: { id: SETS[id][1] }, cards: cards.map((c) => ({ id: c.id })) });
  }
  send(404, { error: 'Endpoint or id not found' });
});
await new Promise((r) => mock.listen(MOCK_PORT, r));

const env = { ...process.env, TCGDEX_BASE: `http://localhost:${MOCK_PORT}`, STORE_FILE };
delete env.UPSTASH_REDIS_REST_URL; delete env.KV_REST_API_URL;
let failed = false, app;
const check = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed = true; console.log('  FAIL', name, '\n      ', String(e.message).slice(0, 400)); } };
const get = (p, cookie) => fetch(`http://localhost:${APP_PORT}${p}`, { headers: cookie ? { cookie } : {} });
const txt = async (p, cookie) => (await get(p, cookie)).text();

try {
  // 1. Relevé précédent (il y a 10 jours) + relevé du jour produit par le vrai script
  const old = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
  const { putSnapshot, listDays } = await import('../lib/store.js');
  process.env.STORE_FILE = STORE_FILE;
  await putSnapshot(old, {
    'fr:sv-1': { n: 'Mew FR', t: 20 }, 'fr:sv-2': { n: 'Mewtwo FR', t: 16 }, 'fr:base1-4': { n: 'Dracaufeu', t: 250 },
    'fr:sv-3': { n: 'Bon marché', t: 0.5 }, 'en:sv-1': { n: 'Charizard EN', t: 20 },
  });
  const snap = await new Promise((resolve) => {
    const c = spawn('node', ['scripts/snapshot.mjs'], { env });
    let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
    c.on('close', (status) => resolve({ status, stdout: out, stderr: '' }));
  });
  await check('script de relevé', async () => {
    assert.equal(snap.status, 0, snap.stdout + snap.stderr);
    assert.match(snap.stdout, /séries suivies : old \(2020-01-01\), s2 \(2026-11-01\)/);
    assert.match(snap.stdout, /7 cartes avec prix, 0 échecs/);
    assert.ok(!hits.includes('/fr/sets/A1'), 'la série TCG Pocket ne doit pas être relevée');
    assert.equal((await listDays()).length, 2);
  });

  // 2. Serveur de production
  fs.rmSync('.next/cache', { recursive: true, force: true });
  app = spawn('npx', ['next', 'start', '-p', String(APP_PORT)], { env, stdio: 'pipe' });
  let logs = ''; app.stdout.on('data', (d) => (logs += d)); app.stderr.on('data', (d) => (logs += d));
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { up = (await get('/')).ok; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  assert.ok(up, 'le serveur Next ne démarre pas\n' + logs);

  await check('accueil FR : classements et drapeaux', async () => {
    const h = await txt('/');
    assert.match(h, /Combien vaut vraiment/);
    assert.match(h, /Plus fortes hausses/); assert.match(h, /Plus fortes baisses/);
    assert.match(h, /Achat recommandé/);
    assert.ok(h.indexOf('Mew FR') < h.indexOf('Dracaufeu'), 'Mew (+50 %) doit précéder Dracaufeu (+20 %)');
    assert.match(h, /Mewtwo FR/);               // baisse de 50 %
    assert.doesNotMatch(h, /Bon marché/);       // < 2 € exclue
    assert.doesNotMatch(h, /Charizard EN/);     // autre langue
    assert.match(h, /10 derniers jours/);
    for (const l of ['Français', 'Español', 'Português', 'Deutsch', 'English', '日本語', 'Italiano']) assert.ok(h.includes(`aria-label="${l}"`), l);
    assert.equal((h.match(/class="flagbtn/g) || []).length, 8);
  });
  await check('accueil EN : classements de la langue choisie', async () => {
    const h = await txt('/', 'lang=en');
    assert.match(h, /Charizard EN/); assert.match(h, /\+100 %/);
    assert.doesNotMatch(h, /Mewtwo FR/);
  });
  await check('accueil sans données pour la langue (de)', async () => assert.match(await txt('/', 'lang=de'), /dès que l’historique/));
  await check('cookie de langue invalide -> français', async () => assert.match(await txt('/', 'lang=klingon'), /Mew FR/));

  await check('recherche : pagination, exclusion TCG Pocket, syntaxe de filtre neutralisée', async () => {
    const p1 = await (await get('/api/search?q=pika&lang=fr')).json();
    assert.equal(p1.cards.length, 23); assert.equal(p1.hasMore, true);        // 24 résultats bruts, 1 carte Pocket retirée
    assert.ok(!p1.cards.some((c) => c.id === 'A1-001'));
    const p2 = await (await get('/api/search?q=pika&lang=fr&page=2')).json();
    assert.ok(p2.cards.length > 0 && p2.hasMore === false);
    assert.ok(!p1.cards.some((c) => p2.cards.some((d) => d.id === c.id)), 'pages distinctes');
    const e = await get('/api/search?q=' + encodeURIComponent('eq:'));
    assert.equal(e.status, 400);                                                // langue absente
    assert.deepEqual((await (await get('/api/search?q=' + encodeURIComponent('eq:') + '&lang=fr')).json()).cards, []);
    const star = await (await get('/api/search?q=' + encodeURIComponent('mew*') + '&lang=fr')).json();
    assert.equal(star.cards[0].id, 'sv-1');
  });
  await check('recherche par langue', async () => {
    const d = await (await get('/api/search?q=mew&lang=fr')).json(); assert.equal(d.cards[0].id, 'sv-1');
    const j = await (await get('/api/search?q=リザ&lang=ja')).json(); assert.equal(j.cards[0].id, 'SV2a-006');
    assert.deepEqual((await (await get('/api/search?q=zzzz&lang=fr')).json()).cards, []);
  });
  await check('recherche : langue absente ou inconnue -> 400', async () => {
    assert.equal((await get('/api/search?q=mew')).status, 400);
    assert.equal((await get('/api/search?q=mew&lang=xx')).status, 400);
  });
  await check('recherche : trop courte / trop longue -> 400', async () => {
    assert.equal((await get('/api/search?q=a&lang=fr')).status, 400);
    assert.equal((await get('/api/search?q=' + 'a'.repeat(61) + '&lang=fr')).status, 400);
  });
  await check('API en panne -> 502', async () => assert.equal((await get('/api/search?q=boom&lang=fr')).status, 502));

  await check('fiche selon la langue du cookie', async () => {
    assert.match(await txt('/card/base1-4'), /Dracaufeu/);
    assert.match(await txt('/card/base1-4'), /Prix élevé/);
    const v = await txt('/card/base1-4'); assert.match(v, /Prix par variante/); assert.match(v, /Reverse holo|Holo/); assert.match(v, /16\/12\/2026/);
    assert.match(await txt('/card/sv-1', 'lang=en'), /Charizard EN/);
    assert.match(await txt('/card/SV2a-006', 'lang=ja'), /リザードンex/);
  });
  await check('fiche sans prix, inconnue, dans la mauvaise langue, id piégé', async () => {
    assert.match(await txt('/card/base1-99'), /pas de prix Cardmarket/);
    assert.equal((await get('/card/zzz-1')).status, 404);
    assert.equal((await get('/card/base1-4', 'lang=en')).status, 404);
    assert.equal((await get('/card/..%2F..%2Fetc')).status, 404);
  });
  await check('API classeurs : refs multi-langues, invalides filtrées', async () => {
    const d = await (await get('/api/cards?refs=' + encodeURIComponent('fr:base1-4,en:sv-1,xx:a-1,fr:../x,fr:zzz-1,ja:SV2a-006'))).json();
    assert.deepEqual(d.cards.map((c) => `${c.lang}:${c.id}`).sort(), ['en:sv-1', 'fr:base1-4', 'ja:SV2a-006']);
    assert.deepEqual((await (await get('/api/cards')).json()).cards, []);
  });
  await check('pages classeurs et légale', async () => {
    const c = await get('/classeurs'); assert.equal(c.status, 200); assert.match(await c.text(), /Mes classeurs/);
    assert.match(await txt('/legal'), /cookie fonctionnel/);
  });
} catch (e) {
  failed = true; console.log('  FAIL', e.message);
} finally {
  app?.kill(); mock.close();
}
console.log(failed ? '\nÉCHEC' : '\nTous les tests de bout en bout passent.');
process.exit(failed ? 1 : 0);
