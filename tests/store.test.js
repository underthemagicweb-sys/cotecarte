import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { putSnapshot, listDays, getSnapshot, usingRedis } from '../lib/store.js';

const realFetch = globalThis.fetch;
const ENV = ['DATABASE_URL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'STORE_FILE'];
test.afterEach(() => { globalThis.fetch = realFetch; for (const k of ENV) delete process.env[k]; });

test('stockage fichier : écriture, fusion, lecture, tri des jours', async () => {
  process.env.STORE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), 's.json');
  assert.equal(usingRedis(), false);
  assert.deepEqual(await listDays(), []);
  await putSnapshot('2026-12-18', { 'fr:a-1': { n: 'A', t: 5 } });
  await putSnapshot('2026-12-08', { 'fr:a-1': { n: 'A', t: 4 } });
  await putSnapshot('2026-12-18', { 'fr:a-2': { n: 'B', t: 6 } });
  assert.deepEqual(await listDays(), ['2026-12-08', '2026-12-18']);
  assert.deepEqual(Object.keys(await getSnapshot('2026-12-18')).sort(), ['fr:a-1', 'fr:a-2']);
  assert.deepEqual(await getSnapshot('2026-01-01'), {});
  assert.deepEqual(await getSnapshot('../etc'), {});
  await assert.rejects(() => putSnapshot('hier', {}));
});

test('stockage fichier : purge au-delà de 45 jours', async () => {
  process.env.STORE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), 's.json');
  await putSnapshot('2026-10-01', { 'fr:a-1': { n: 'A', t: 1 } });
  await putSnapshot('2026-12-18', { 'fr:a-1': { n: 'A', t: 2 } });
  assert.deepEqual(await listDays(), ['2026-12-18']);
});

test('Upstash : commandes REST et lecture HGETALL', async () => {
  process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'tok';
  assert.equal(usingRedis(), true);
  const hashes = {}, sets = {}, log = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://fake.upstash.io');
    assert.equal(init.headers.Authorization, 'Bearer tok');
    const [c, key, ...a] = JSON.parse(init.body);
    log.push(c);
    let result = 'OK';
    if (c === 'HSET') { hashes[key] ||= {}; for (let i = 0; i < a.length; i += 2) hashes[key][a[i]] = a[i + 1]; result = a.length / 2; }
    else if (c === 'SADD') { (sets[key] ||= new Set()).add(a[0]); result = 1; }
    else if (c === 'SMEMBERS') result = [...(sets[key] || [])];
    else if (c === 'HGETALL') result = Object.entries(hashes[key] || {}).flat();
    else if (c === 'SREM') { sets[key]?.delete(a[0]); result = 1; }
    else if (c === 'DEL') { delete hashes[key]; result = 1; }
    return { ok: true, status: 200, json: async () => ({ result }) };
  };
  const big = Object.fromEntries(Array.from({ length: 450 }, (_, i) => [`fr:c-${i}`, { n: `N${i}`, t: i }]));
  await putSnapshot('2026-12-18', big);
  assert.equal(log.filter((c) => c === 'HSET').length, 3); // 450 champs × 2 = 900 éléments, par lots de 400
  assert.ok(log.includes('EXPIRE'));
  assert.deepEqual(await listDays(), ['2026-12-18']);
  const back = await getSnapshot('2026-12-18');
  assert.equal(Object.keys(back).length, 450);
  assert.deepEqual(back['fr:c-7'], { n: 'N7', t: 7 });
});

test('Upstash : erreur serveur -> exception', async () => {
  process.env.KV_REST_API_URL = 'https://fake.upstash.io';
  process.env.KV_REST_API_TOKEN = 'tok';
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: 'WRONGPASS' }) });
  await assert.rejects(() => listDays(), /WRONGPASS/);
});
