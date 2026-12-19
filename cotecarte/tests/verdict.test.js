import test from 'node:test';
import assert from 'node:assert/strict';
import { computeVerdict } from '../lib/verdict.js';

test('données absentes ou invalides -> unknown', () => {
  assert.equal(computeVerdict(null).level, 'unknown');
  assert.equal(computeVerdict({}).level, 'unknown');
  assert.equal(computeVerdict({ trend: 10, avg30: 0 }).level, 'unknown');
  assert.equal(computeVerdict({ trend: NaN, avg30: 10 }).level, 'unknown');
  assert.equal(computeVerdict({ trend: '10', avg30: 10 }).level, 'unknown');
});

test('hausse >= 15 % -> high', () => {
  const v = computeVerdict({ trend: 11.5, avg30: 10 });
  assert.equal(v.level, 'high');
  assert.equal(v.pct, 15);
});

test('juste sous 15 % -> fair', () => {
  assert.equal(computeVerdict({ trend: 11.4, avg30: 10 }).level, 'fair');
});

test('baisse >= 10 % -> low', () => {
  const v = computeVerdict({ trend: 9, avg30: 10 });
  assert.equal(v.level, 'low');
  assert.match(v.detail, /10 %/);
});

test('stable -> fair avec signe', () => {
  const v = computeVerdict({ trend: 10.3, avg30: 10 });
  assert.equal(v.level, 'fair');
  assert.match(v.detail, /\+3 %/);
});

test('carte à moins de 0,50 € -> toujours fair', () => {
  assert.equal(computeVerdict({ trend: 0.4, avg30: 0.2 }).level, 'fair');
});
