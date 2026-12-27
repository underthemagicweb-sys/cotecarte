import pg from 'pg';
import { SCHEMA } from './schema.js';

let pool = null;
let ready = null;

function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL manquante : ajoutez une base PostgreSQL (voir README).');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // On retire sslmode de l'URL pour piloter SSL nous-mêmes (Neon, Supabase : SSL obligatoire).
  const clean = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
  return new pg.Pool({
    connectionString: clean,
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 10000,
    ssl: local ? false : { rejectUnauthorized: false },
  });
}

async function ensureSchema() {
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock(727274)'); // évite les courses entre démarrages simultanés
    await c.query(SCHEMA);
  } finally {
    try { await c.query('SELECT pg_advisory_unlock(727274)'); } catch { /* ignoré */ }
    c.release();
  }
}

async function init() {
  if (!pool) pool = makePool();
  if (!ready) ready = ensureSchema().catch((e) => { ready = null; throw e; });
  await ready;
  return pool;
}

export async function query(text, params) { return (await init()).query(text, params); }

export async function tx(fn) {
  const c = await (await init()).connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch { /* ignoré */ }
    throw e;
  } finally {
    c.release();
  }
}

export async function closeDb() {
  if (pool) { await pool.end(); pool = null; ready = null; }
}
