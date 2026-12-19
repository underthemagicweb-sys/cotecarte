import test from 'node:test';
import assert from 'node:assert/strict';
import { searchCards, getCard, normalizePricing, isValidId, imageUrl } from '../lib/tcgdex.js';

const realFetch = globalThis.fetch;
const mockFetch = (handler) => { globalThis.fetch = async (url) => handler(String(url)); };
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
test.afterEach(() => { globalThis.fetch = realFetch; });

test('isValidId rejette les identifiants dangereux', () => {
  assert.ok(isValidId('base1-4'));
  assert.ok(!isValidId('../etc/passwd'));
  assert.ok(!isValidId('a b'));
  assert.ok(!isValidId(''));
  assert.ok(!isValidId(undefined));
});

test('imageUrl', () => {
  assert.equal(imageUrl('https://x/y/4', 'low'), 'https://x/y/4/low.webp');
  assert.equal(imageUrl(undefined), null);
});

test('normalizePricing : normal, holo, absent', () => {
  assert.equal(normalizePricing({}), null);
  assert.equal(normalizePricing({ pricing: { cardmarket: {} } }), null);
  const n = normalizePricing({ pricing: { cardmarket: { trend: 5, avg30: 4, unit: 'EUR' } } });
  assert.equal(n.trend, 5);
  assert.equal(n.avg7, null);
  const h = normalizePricing({ pricing: { cardmarket: { 'trend-holo': 9, 'avg30-holo': 8 } } });
  assert.equal(h.trend, 9);
  assert.equal(h.avg30, 8);
});

test('searchCards : requête courte -> aucun appel réseau', async () => {
  mockFetch(() => { throw new Error('ne doit pas être appelé'); });
  assert.deepEqual(await searchCards('a'), []);
});

test('searchCards : mappe les résultats et ignore les entrées invalides', async () => {
  mockFetch((url) => {
    assert.match(url, /cards\?name=pika/);
    return json([
      { id: 'base1-58', localId: '58', name: 'Pikachu', image: 'https://assets/base1/58' },
      { id: '../bad', name: 'X' },
      { id: 'sv1-1', name: 'Sans image' },
    ]);
  });
  const r = await searchCards('pika');
  assert.equal(r.length, 2);
  assert.equal(r[0].image, 'https://assets/base1/58/low.webp');
  assert.equal(r[1].image, null);
});

test('searchCards : réponse non-tableau -> []', async () => {
  mockFetch(() => json({ oops: true }));
  assert.deepEqual(await searchCards('pikachu'), []);
});

test('searchCards : erreur serveur -> exception', async () => {
  mockFetch(() => json({}, 500));
  await assert.rejects(() => searchCards('pikachu'));
});

test('getCard : carte complète avec verdict', async () => {
  mockFetch(() => json({
    id: 'base1-4', localId: '4', name: 'Dracaufeu', rarity: 'Rare Holo',
    image: 'https://assets/base1/4', set: { name: 'Set de Base' },
    pricing: { cardmarket: { unit: 'EUR', trend: 300, avg30: 250, avg7: 280, avg1: 290, low: 200 } },
  }));
  const c = await getCard('base1-4');
  assert.equal(c.name, 'Dracaufeu');
  assert.equal(c.setName, 'Set de Base');
  assert.equal(c.verdict.level, 'high');
  assert.equal(c.image, 'https://assets/base1/4/high.webp');
});

test('getCard : 404 -> null, id invalide -> null sans appel', async () => {
  mockFetch(() => json({}, 404));
  assert.equal(await getCard('zzz-1'), null);
  mockFetch(() => { throw new Error('ne doit pas être appelé'); });
  assert.equal(await getCard('../x'), null);
});

test('getCard : carte sans prix -> verdict unknown', async () => {
  mockFetch(() => json({ id: 'a-1', name: 'Test' }));
  const c = await getCard('a-1');
  assert.equal(c.pricing, null);
  assert.equal(c.verdict.level, 'unknown');
});
