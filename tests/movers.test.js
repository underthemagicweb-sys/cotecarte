import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBaselineDay, computeMovers, approxBaseline } from '../lib/movers.js';

test('pickBaselineDay : vise 10 jours, borne 2 à 14', () => {
  const days = ['2026-12-01', '2026-12-08', '2026-12-17', '2026-12-18'];
  assert.deepEqual(pickBaselineDay(days, '2026-12-18'), { day: '2026-12-08', age: 10 });
  assert.equal(pickBaselineDay(['2026-12-17', '2026-12-18'], '2026-12-18'), null); // 1 jour : trop court
  assert.equal(pickBaselineDay(['2026-11-01', '2026-12-18'], '2026-12-18'), null); // trop vieux
  assert.equal(pickBaselineDay([], '2026-12-18'), null);
  // à égalité, préfère le plus ancien (période plus longue)
  assert.equal(pickBaselineDay(['2026-12-07', '2026-12-09', '2026-12-18'], '2026-12-18').day, '2026-12-07');
});

test('computeMovers : classe, filtre les cartes bon marché et incomplètes', () => {
  const cur = {
    'fr:a-1': { n: 'A', t: 20, i: 'img/a' },
    'fr:a-2': { n: 'B', t: 5 },
    'fr:a-3': { n: 'C', t: 10 },
    'fr:a-4': { n: 'Pas cher', t: 1.5 },   // < 2 € ignorée
    'fr:a-5': { n: 'Sans base', t: 50 },   // absente du relevé précédent
    'fr:a-6': { n: 'Stable', t: 10 },
    'fr:a-7': { n: 'Invalide', t: 'x' },
  };
  const base = { 'fr:a-1': { t: 10 }, 'fr:a-2': { t: 10 }, 'fr:a-3': { t: 8 }, 'fr:a-4': { t: 0.5 }, 'fr:a-6': { t: 10 }, 'fr:a-7': { t: 10 } };
  const { up, down } = computeMovers(cur, base);
  assert.deepEqual(up.map((r) => r.name), ['A', 'C']);
  assert.equal(up[0].pct, 100);
  assert.deepEqual(down.map((r) => r.name), ['B']);
  assert.equal(down[0].pct, -50);
});

test('computeMovers : limite à 10', () => {
  const cur = {}, base = {};
  for (let i = 0; i < 25; i++) { cur[`fr:x-${i}`] = { n: `N${i}`, t: 10 + i }; base[`fr:x-${i}`] = { t: 5 }; }
  assert.equal(computeMovers(cur, base).up.length, 10);
});

test('approxBaseline utilise la moyenne 7 jours', () => {
  assert.deepEqual(approxBaseline({ 'fr:a-1': { t: 5, a7: 4 }, 'fr:a-2': { t: 5, a7: null } }), { 'fr:a-1': { t: 4 } });
});
