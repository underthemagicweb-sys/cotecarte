import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../lib/binders.js';

test('créer, renommer, supprimer', () => {
  let s = B.createBinder(B.emptyState(), '  Ma   collection  ', 'b1');
  assert.equal(s.binders[0].name, 'Ma collection');
  assert.equal(B.createBinder(s, '   ', 'b2'), s);
  s = B.renameBinder(s, 'b1', 'Rares');
  assert.equal(s.binders[0].name, 'Rares');
  assert.equal(B.renameBinder(s, 'b1', ''), s);
  s = B.deleteBinder(s, 'b1');
  assert.equal(s.binders.length, 0);
});

test('addCard cumule les quantités par langue', () => {
  let s = B.createBinder(B.emptyState(), 'C', 'b1');
  s = B.addCard(s, 'b1', { id: 'base1-4', lang: 'fr' });
  s = B.addCard(s, 'b1', { id: 'base1-4', lang: 'fr' });
  s = B.addCard(s, 'b1', { id: 'base1-4', lang: 'en' });
  assert.deepEqual(s.binders[0].cards, [{ id: 'base1-4', lang: 'fr', qty: 2 }, { id: 'base1-4', lang: 'en', qty: 1 }]);
  assert.equal(B.addCard(s, 'b1', { id: '../x', lang: 'fr' }), s);
  assert.equal(B.addCard(s, 'b1', { id: 'a-1', lang: 'xx' }), s);
});

test('setQty : modifie, plafonne, supprime à zéro', () => {
  let s = B.addCard(B.createBinder(B.emptyState(), 'C', 'b1'), 'b1', { id: 'a-1', lang: 'fr' });
  s = B.setQty(s, 'b1', 'fr:a-1', 5);
  assert.equal(s.binders[0].cards[0].qty, 5);
  s = B.setQty(s, 'b1', 'fr:a-1', 99999);
  assert.equal(s.binders[0].cards[0].qty, B.MAX_QTY);
  s = B.setQty(s, 'b1', 'fr:a-1', 0);
  assert.equal(s.binders[0].cards.length, 0);
});

test('sanitize rejette tout ce qui est invalide', () => {
  assert.deepEqual(B.sanitize(null), B.emptyState());
  assert.deepEqual(B.sanitize('x'), B.emptyState());
  assert.deepEqual(B.sanitize({ binders: 'x' }), B.emptyState());
  const s = B.sanitize({ binders: [
    { id: 'ok', name: 'Bon', cards: [
      { id: 'a-1', lang: 'fr', qty: 2 }, { id: 'a-1', lang: 'fr', qty: 9 },   // doublon
      { id: '../x', lang: 'fr', qty: 1 }, { id: 'a-2', lang: 'xx', qty: 1 }, // invalides
      { id: 'a-3', lang: 'en', qty: 0 }, { id: 'a-4', lang: 'en', qty: 'abc' }, null,
    ] },
    { id: 'ok', name: 'Doublon', cards: [] },
    { id: 'bad id', name: 'X', cards: [] },
    { id: 'n', name: '   ', cards: [] },
    null,
  ] });
  assert.equal(s.binders.length, 1);
  assert.deepEqual(s.binders[0].cards, [{ id: 'a-1', lang: 'fr', qty: 2 }]);
});

test('loadState / saveState : aller-retour et stockage défaillant', () => {
  const mem = {}; const storage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  assert.deepEqual(B.loadState(storage), B.emptyState());
  const s = B.addCard(B.createBinder(B.emptyState(), 'C', 'b1'), 'b1', { id: 'a-1', lang: 'ja' });
  assert.ok(B.saveState(s, storage));
  assert.deepEqual(B.loadState(storage), s);
  mem[B.STORAGE_KEY] = '{pas du json';
  assert.deepEqual(B.loadState(storage), B.emptyState());
  assert.equal(B.saveState(s, { setItem() { throw new Error('quota'); } }), false);
  assert.deepEqual(B.loadState({ getItem() { throw new Error('bloqué'); } }), B.emptyState());
});
