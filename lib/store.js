import fs from 'node:fs';
import path from 'node:path';

// Stockage des relevés de prix. Upstash Redis (REST) en production,
// fichier JSON local sinon (développement et tests uniquement).
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEEP_DAYS = 45;
const DAYS_KEY = 'snap:days';

const cfg = () => {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
};
export const usingRedis = () => !!cfg();

async function cmd(c, args) {
  const res = await fetch(c.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.error) throw new Error(`store: ${d.error || res.status}`);
  return d.result;
}

const file = () => process.env.STORE_FILE || path.join(process.cwd(), '.data', 'store.json');
const readFile = () => {
  try { const d = JSON.parse(fs.readFileSync(file(), 'utf8')); return d && typeof d.days === 'object' ? d : { days: {} }; }
  catch { return { days: {} }; }
};
const writeFile = (d) => { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(d)); };

const ageDays = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 864e5);

export async function putSnapshot(day, entries) {
  if (!DAY_RE.test(day)) throw new Error('jour invalide');
  const c = cfg();
  if (c) {
    const key = `snap:${day}`;
    const flat = Object.entries(entries).flatMap(([k, v]) => [k, JSON.stringify(v)]);
    for (let i = 0; i < flat.length; i += 400) await cmd(c, ['HSET', key, ...flat.slice(i, i + 400)]);
    await cmd(c, ['EXPIRE', key, String(KEEP_DAYS * 86400)]);
    await cmd(c, ['SADD', DAYS_KEY, day]);
    const days = (await cmd(c, ['SMEMBERS', DAYS_KEY])) || [];
    for (const d of days.filter((d) => ageDays(day, d) > KEEP_DAYS)) { await cmd(c, ['SREM', DAYS_KEY, d]); await cmd(c, ['DEL', `snap:${d}`]); }
    return;
  }
  const d = readFile();
  d.days[day] = { ...(d.days[day] || {}), ...entries };
  for (const k of Object.keys(d.days)) if (ageDays(day, k) > KEEP_DAYS) delete d.days[k];
  writeFile(d);
}

export async function listDays() {
  const c = cfg();
  const days = c ? (await cmd(c, ['SMEMBERS', DAYS_KEY])) || [] : Object.keys(readFile().days);
  return days.filter((d) => DAY_RE.test(d)).sort();
}

export async function getSnapshot(day) {
  if (!DAY_RE.test(day)) return {};
  const c = cfg();
  if (!c) return readFile().days[day] || {};
  const raw = (await cmd(c, ['HGETALL', `snap:${day}`])) || [];
  const pairs = Array.isArray(raw) ? raw : Object.entries(raw).flat();
  const out = {};
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    try { out[pairs[i]] = JSON.parse(pairs[i + 1]); } catch { /* entrée illisible ignorée */ }
  }
  return out;
}
