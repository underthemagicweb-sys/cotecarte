import test from 'node:test';
import assert from 'node:assert/strict';
import {
  searchCards, getCard, normalizePricing, variantPrices, cleanQuery, isValidId, imageUrl,
  listSets, getSet, getPocketSetIds, recentSets, PAGE_SIZE,
} from '../lib/tcgdex.js';

const realFetch = globalThis.fetch;
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
let calls = [];
const mockFetch = (handler) => { calls = []; globalThis.fetch = async (url) => { calls.push(String(url)); return handler(String(url)); }; };
test.afterEach(() => { globalThis.fetch = realFetch; });

test('isValidId rejette les identifiants dangereux', () => {
  for (const bad of ['../etc/passwd', '..', '.', '-x', 'a b', '', undefined, 'a/b']) assert.ok(!isValidId(bad), String(bad));
  for (const ok of ['base1-4', 'SV2a-006', 'sv03.5-001', 'A1-001']) assert.ok(isValidId(ok), ok);
});

test('imageUrl : qualité et extension ajoutées', () => {
  assert.equal(imageUrl('https://x/y/4', 'low'), 'https://x/y/4/low.webp');
  assert.equal(imageUrl('https://x/y/4', 'high'), 'https://x/y/4/high.webp');
  assert.equal(imageUrl(undefined), null);
});

test('cleanQuery neutralise la syntaxe de filtrage TCGdex', () => {
  assert.equal(cleanQuery('  pika*chu | raichu '), 'pika chu raichu');
  assert.equal(cleanQuery('eq:Furret'), 'Furret');
  assert.equal(cleanQuery('not:like:  Pikachu'), 'Pikachu');
  assert.equal(cleanQuery('null:'), '');
  assert.equal(cleanQuery("Mr. Mime d'Alola"), "Mr. Mime d'Alola");
  assert.equal(cleanQuery('a'.repeat(200)).length, 60);
});

test('normalizePricing : normal, holo, null explicite, absent', () => {
  assert.equal(normalizePricing({}), null);
  assert.equal(normalizePricing({ pricing: { cardmarket: null, tcgplayer: null } }), null);
  assert.equal(normalizePricing({ pricing: { cardmarket: {} } }), null);
  const n = normalizePricing({ pricing: { cardmarket: { trend: 5, avg30: 4, unit: 'EUR', updated: '2026-12-17T10:14:08.614Z' } } });
  assert.equal(n.trend, 5); assert.equal(n.avg7, null); assert.equal(n.updated, '2026-12-17T10:14:08.614Z');
  const h = normalizePricing({ pricing: { cardmarket: { 'trend-holo': 9, 'avg30-holo': 8 } } });
  assert.equal(h.trend, 9); assert.equal(h.avg30, 8);
});

test('variantPrices : lit variants_detailed, ignore les variantes sans prix', () => {
  const v = variantPrices({ variants_detailed: [
    { type: 'normal', pricing: { cardmarket: { trend: 0.08, low: 0.02, avg: 0.1 } } },
    { type: 'reverse', subtype: 'shadowless', stamp: ['w-promo'], pricing: { cardmarket: { trend: 0.3 } } },
    { type: 'holo', pricing: { cardmarket: null } },
    { type: 'holo' }, null,
  ] });
  assert.deepEqual(v.map((x) => [x.label, x.trend]), [['Normale', 0.08], ['Reverse holo · shadowless · w-promo', 0.3]]);
  assert.deepEqual(variantPrices({}), []);
});

test('getPocketSetIds : série tcgp, tolère les pannes', async () => {
  mockFetch((url) => { assert.match(url, /\/v2\/fr\/series\/tcgp$/); return json({ id: 'tcgp', sets: [{ id: 'A1' }, { id: '../x' }, { id: 'A1a' }] }); });
  assert.deepEqual(await getPocketSetIds('fr'), ['A1', 'A1a']);
  mockFetch(() => json({}, 500));
  assert.deepEqual(await getPocketSetIds('fr'), []);
  assert.deepEqual(await getPocketSetIds('xx'), []);
});

test('searchCards : requête courte ou langue inconnue -> aucun appel réseau', async () => {
  mockFetch(() => { throw new Error('ne doit pas être appelé'); });
  assert.deepEqual(await searchCards('a', 'fr'), { cards: [], hasMore: false });
  assert.deepEqual(await searchCards('pikachu', 'xx'), { cards: [], hasMore: false });
  assert.deepEqual(await searchCards('eq:', 'fr'), { cards: [], hasMore: false });
});

test('searchCards : URL, pagination, exclusion des cartes Pocket et invalides', async () => {
  mockFetch((url) => {
    if (url.includes('/series/tcgp')) return json({ sets: [{ id: 'A1' }] });
    return json([
      { id: 'base1-58', localId: '58', name: 'Pikachu', image: 'https://assets/base1/58' },
      { id: 'A1-094', localId: '094', name: 'Pikachu Pocket', image: 'https://assets/A1/94' },
      { id: '../bad', name: 'X' },
      { id: 'sv1-1', name: 'Sans image' },
    ]);
  });
  const r = await searchCards('pika*', 'de', 3);
  const searchUrl = calls.find((u) => u.includes('/cards?'));
  assert.equal(searchUrl, `https://api.tcgdex.net/v2/de/cards?name=pika&pagination:page=3&pagination:itemsPerPage=${PAGE_SIZE}`);
  assert.deepEqual(r.cards.map((c) => c.id), ['base1-58', 'sv1-1']);
  assert.equal(r.cards[0].image, 'https://assets/base1/58/low.webp');
  assert.equal(r.cards[1].image, null);
  assert.equal(r.hasMore, false);
});

test('searchCards : hasMore quand la page est pleine, page bornée', async () => {
  mockFetch((url) => url.includes('/series/') ? json({ sets: [] }) : json(Array.from({ length: PAGE_SIZE }, (_, i) => ({ id: `s-${i}`, name: 'N' }))));
  assert.equal((await searchCards('pika', 'fr', 'abc')).hasMore, true);
  assert.match(calls.find((u) => u.includes('/cards?')), /pagination:page=1&/);
  await searchCards('pika', 'fr', 999999);
  assert.match(calls.at(-1) + calls.at(-2), /pagination:page=50&/);
});

test('searchCards : réponse non-tableau, 404 (langue sans données) -> vide', async () => {
  mockFetch(() => json({ oops: true }));
  assert.deepEqual(await searchCards('pikachu', 'fr'), { cards: [], hasMore: false });
  mockFetch(() => json({ type: 'https://tcgdex.dev/errors/language-invalid', status: 404 }, 404));
  assert.deepEqual(await searchCards('pikachu', 'fr'), { cards: [], hasMore: false });
});

test('API en erreur serveur : une nouvelle tentative puis exception', async () => {
  mockFetch((url) => (url.includes('/series/') ? json({ sets: [] }) : json({}, 500)));
  await assert.rejects(() => searchCards('pikachu', 'fr'), /TCGdex 500/);
  assert.equal(calls.filter((u) => u.includes('/cards?')).length, 2);
});

test('erreur 400 : pas de nouvelle tentative', async () => {
  mockFetch((url) => (url.includes('/series/') ? json({ sets: [] }) : json({}, 400)));
  await assert.rejects(() => searchCards('pikachu', 'fr'));
  assert.equal(calls.filter((u) => u.includes('/cards?')).length, 1);
});

test('getCard : fiche complète, prix par variante, verdict', async () => {
  mockFetch(() => json({
    id: 'base1-4', localId: '4', name: 'Dracaufeu', rarity: 'Rare Holo',
    image: 'https://assets/base1/4', set: { id: 'base1', name: 'Set de Base' },
    pricing: { tcgplayer: null, cardmarket: { unit: 'EUR', trend: 300, avg30: 250, avg7: 280, avg1: 290, low: 200 } },
    variants_detailed: [{ type: 'holo', pricing: { cardmarket: { trend: 310 } } }],
  }));
  const c = await getCard('base1-4', 'ja');
  assert.equal(c.lang, 'ja'); assert.equal(c.name, 'Dracaufeu'); assert.equal(c.setName, 'Set de Base'); assert.equal(c.setId, 'base1');
  assert.equal(c.verdict.level, 'high');
  assert.equal(c.image, 'https://assets/base1/4/high.webp');
  assert.equal(c.imageLow, 'https://assets/base1/4/low.webp');
  assert.deepEqual(c.variantPrices, [{ label: 'Holo', trend: 310, low: null, avg: null }]);
});

test('getCard : 404, id invalide, langue invalide', async () => {
  mockFetch(() => json({ error: 'Endpoint or id not found' }, 404));
  assert.equal(await getCard('zzz-1', 'fr'), null);
  mockFetch(() => { throw new Error('ne doit pas être appelé'); });
  assert.equal(await getCard('../x', 'fr'), null);
  assert.equal(await getCard('a-1', 'klingon'), null);
});

test('getCard : pricing.cardmarket null -> verdict unknown', async () => {
  mockFetch(() => json({ id: 'a-1', name: 'Test', pricing: { cardmarket: null, tcgplayer: null } }));
  const c = await getCard('a-1', 'fr');
  assert.equal(c.pricing, null); assert.equal(c.verdict.level, 'unknown'); assert.deepEqual(c.variantPrices, []);
});

test('listSets et getSet', async () => {
  mockFetch((url) => {
    if (url.endsWith('/zh-tw/sets')) return json([{ id: 'a1', name: 'A' }, { id: '../x', name: 'B' }]);
    if (url.endsWith('/zh-tw/sets/a1')) return json({ id: 'a1', name: 'A', releaseDate: '2026-01-02', serie: { id: 'sv' }, cards: [{ id: 'a1-1' }, { id: '..' }] });
    return json({}, 404);
  });
  assert.deepEqual(await listSets('zh-tw'), [{ id: 'a1', name: 'A' }]);
  const set = await getSet('zh-tw', 'a1');
  assert.deepEqual(set.cards, [{ id: 'a1-1', name: 'a1-1', localId: '', image: null }]);
  assert.equal(set.releaseDate, '2026-01-02'); assert.equal(set.serieId, 'sv'); assert.equal(set.total, 1);
  assert.equal(await getSet('zh-tw', 'zz'), null);
});

test('recentSets : ignore Pocket, trie par date de sortie, garde les n plus récentes', async () => {
  const detail = { s1: ['2020-01-01', 'sv'], s2: ['2022-01-01', 'sv'], s3: ['2021-06-01', 'swsh'], s4: ['2024-03-01', 'sv'], A1: ['2025-01-01', 'tcgp'] };
  mockFetch((url) => {
    if (url.endsWith('/fr/sets')) return json(['s1', 's2', 's3', 's4', 'A1'].map((id) => ({ id, name: id })));
    if (url.endsWith('/series/tcgp')) return json({ sets: [{ id: 'A1' }] });
    const id = url.split('/').pop();
    return json({ id, name: id, releaseDate: detail[id][0], serie: { id: detail[id][1] }, cards: [{ id: `${id}-1` }] });
  });
  assert.deepEqual((await recentSets('fr', 2)).map((s) => s.id), ['s2', 's4']);
  assert.ok(!calls.some((u) => u.endsWith('/sets/A1')), 'les séries Pocket ne sont pas téléchargées');
  assert.deepEqual((await recentSets('fr', 4, ['s1', 'A1', 's3'])).map((s) => s.id), ['s1', 's3']);
});

test('recentSets : la liste /sets n\'est pas chronologique, la date de chaque série décide', async () => {
  const dates = { n1: '2026-05-01', o1: '2019-01-01', o2: '2018-01-01', o3: '2017-01-01', o4: '2016-01-01', fut: '2099-01-01', nodate: null };
  mockFetch((url) => {
    if (url.endsWith('/ja/sets')) return json(['o1', 'n1', 'o2', 'fut', 'o3', 'nodate', 'o4'].map((id) => ({ id, name: id })));
    if (url.endsWith('/series/tcgp')) return json({ sets: [] });
    const id = url.split('/').pop();
    return json({ id, name: id, releaseDate: dates[id], serie: { id: 'sv' }, cards: [{ id: `${id}-1` }] });
  });
  assert.deepEqual((await recentSets('ja', 1, [], '2026-12-28')).map((s) => s.id), ['n1'], 'la plus récente, même au milieu de la liste');
  assert.deepEqual((await recentSets('ja', 3, [], '2026-12-28')).map((s) => s.id), ['o2', 'o1', 'n1']);
  assert.ok(!(await recentSets('ja', 9, [], '2026-12-28')).some((s) => ['fut', 'nodate'].includes(s.id)), 'séries futures ou sans date ignorées');
});
