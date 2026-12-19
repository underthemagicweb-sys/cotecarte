// Test de bout en bout : faux serveur TCGdex + serveur Next de production.
// Usage : npm run build && npm run smoke
import http from 'node:http';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const MOCK_PORT = 4599, APP_PORT = 4598;
const card = (id, name, cm) => ({
  id, localId: id.split('-')[1], name, rarity: 'Rare Holo', image: `http://localhost:${MOCK_PORT}/img/${id}`,
  set: { name: 'Set de Base' }, pricing: cm ? { cardmarket: { unit: 'EUR', updated: '2026-12-16T10:00:00Z', ...cm } } : undefined,
});
const DB = {
  'base1-4': card('base1-4', 'Dracaufeu', { trend: 300, avg: 280, low: 220, avg1: 295, avg7: 285, avg30: 240 }),
  'base1-58': card('base1-58', 'Pikachu', { trend: 6.2, avg30: 6, avg7: 6.1, avg1: 6.2, low: 3 }),
  'base1-99': card('base1-99', 'SansPrix', null),
};
const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('content-type', 'application/json');
  if (u.pathname === '/cards' && u.searchParams.get('name') === 'boom') { res.statusCode = 500; return res.end('{}'); }
  if (u.pathname === '/cards') {
    const n = (u.searchParams.get('name') || '').toLowerCase();
    return res.end(JSON.stringify(Object.values(DB).filter((c) => c.name.toLowerCase().includes(n))
      .map(({ id, localId, name, image }) => ({ id, localId, name, image }))));
  }
  const m = u.pathname.match(/^\/cards\/(.+)$/);
  if (m && DB[m[1]]) return res.end(JSON.stringify(DB[m[1]]));
  res.statusCode = 404; res.end('{}');
});
await new Promise((r) => mock.listen(MOCK_PORT, r));

const app = spawn('npx', ['next', 'start', '-p', String(APP_PORT)], {
  env: { ...process.env, TCGDEX_BASE: `http://localhost:${MOCK_PORT}` }, stdio: 'pipe',
});
let logs = ''; app.stdout.on('data', (d) => (logs += d)); app.stderr.on('data', (d) => (logs += d));
const get = (p) => fetch(`http://localhost:${APP_PORT}${p}`);

let ok = false;
for (let i = 0; i < 40 && !ok; i++) { try { ok = (await get('/')).ok; } catch { await new Promise((r) => setTimeout(r, 500)); } }
let failed = false;
const check = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed = true; console.log('  FAIL', name, '\n      ', e.message); } };

try {
  assert.ok(ok, 'le serveur Next ne démarre pas\n' + logs);
  await check('accueil', async () => { const h = await (await get('/')).text(); assert.match(h, /Combien vaut vraiment/); });
  await check('recherche valide', async () => { const r = await get('/api/search?q=drac'); const d = await r.json(); assert.equal(r.status, 200); assert.equal(d.cards[0].id, 'base1-4'); });
  await check('recherche sans résultat', async () => { const d = await (await get('/api/search?q=zzzz')).json(); assert.deepEqual(d.cards, []); });
  await check('recherche trop courte -> 400', async () => assert.equal((await get('/api/search?q=a')).status, 400));
  await check('recherche trop longue -> 400', async () => assert.equal((await get('/api/search?q=' + 'a'.repeat(61))).status, 400));
  await check('API en panne -> 502', async () => { const r = await get('/api/search?q=boom'); assert.equal(r.status, 502); assert.ok((await r.json()).error); });
  await check('fiche : prix élevé', async () => { const h = await (await get('/card/base1-4')).text(); assert.match(h, /Dracaufeu/); assert.match(h, /Prix élevé/); assert.match(h, /<svg/); });
  await check('fiche : prix dans la norme', async () => { const h = await (await get('/card/base1-58')).text(); assert.match(h, /Prix dans la norme/); });
  await check('fiche : sans prix', async () => { const h = await (await get('/card/base1-99')).text(); assert.match(h, /Données insuffisantes/); assert.match(h, /pas de prix Cardmarket/); });
  await check('fiche inconnue -> 404', async () => assert.equal((await get('/card/zzz-1')).status, 404));
  await check('id piégé -> 404', async () => assert.equal((await get('/card/..%2F..%2Fetc')).status, 404));
  await check('API suivi : filtre ids invalides', async () => { const d = await (await get('/api/cards?ids=base1-4,../x,zzz-1,base1-58')).json(); assert.deepEqual(d.cards.map((c) => c.id).sort(), ['base1-4', 'base1-58']); });
  await check('API suivi : vide', async () => assert.deepEqual((await (await get('/api/cards')).json()).cards, []));
  await check('page suivi', async () => assert.equal((await get('/suivi')).status, 200));
  await check('page légale', async () => assert.match(await (await get('/legal')).text(), /Mentions légales/));
} finally {
  app.kill(); mock.close();
}
console.log(failed ? '\nÉCHEC' : '\nTous les tests de bout en bout passent.');
process.exit(failed ? 1 : 0);
