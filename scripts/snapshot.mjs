// Relevé quotidien des prix (alimente le classement hausses/baisses sur 10 jours).
// Lancé chaque jour par GitHub Actions (.github/workflows/snapshot.yml).
// Variable : DATABASE_URL (la même base PostgreSQL que le site ; obligatoire en production)
//   SNAPSHOT_RECENT_SETS (défaut 4) : nombre de séries physiques récentes par langue (TCG Pocket exclu : pas de prix)
//   SNAPSHOT_SETS : liste d'identifiants de séries à suivre (ex. "sv08,sv09"), remplace le réglage ci-dessus
//   SNAPSHOT_CONCURRENCY (défaut 4) : requêtes en parallèle (soyez courtois avec l'API)
import { LANGS } from '../lib/langs.js';
import { recentSets, getCard } from '../lib/tcgdex.js';
import { putSnapshot, storeMode } from '../lib/store.js';

const RECENT = Number(process.env.SNAPSHOT_RECENT_SETS || 4);
const ONLY = (process.env.SNAPSHOT_SETS || '').split(',').map((s) => s.trim()).filter(Boolean);
const CONC = Math.max(1, Number(process.env.SNAPSHOT_CONCURRENCY || 4));
const day = new Date().toISOString().slice(0, 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, n = 3) {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) { if (i >= n - 1) throw e; await sleep(500 * 2 ** i); }
  }
}
async function pool(items, worker) {
  let i = 0;
  await Promise.all(Array.from({ length: CONC }, async () => { while (i < items.length) await worker(items[i++]); }));
}

if (storeMode() === 'file') console.warn('Aucune base configurée (DATABASE_URL) : écriture dans .data/store.json (test local uniquement).');

const entries = {};
let failed = 0;
for (const { code } of LANGS) {
  let chosen;
  try { chosen = await retry(() => recentSets(code, RECENT, ONLY)); }
  catch (e) { console.warn(`[${code}] séries indisponibles : ${e.message}`); continue; }
  console.log(`[${code}] séries suivies : ${chosen.map((s) => `${s.id} (${s.releaseDate || '?'})`).join(', ') || 'aucune'}`);
  for (const set of chosen) {
    await pool(set.cards, async (c) => {
      try {
        const card = await retry(() => getCard(c.id, code));
        const t = card?.pricing?.trend;
        if (typeof t === 'number') {
          entries[`${code}:${card.id}`] = {
            n: card.name, s: card.setName, t,
            i: card.image ? card.image.replace(/\/high\.webp$/, '') : null,
            a7: typeof card.pricing.avg7 === 'number' ? card.pricing.avg7 : null,
          };
        }
      } catch { failed++; }
    });
  }
}

const n = Object.keys(entries).length;
console.log(`${n} cartes avec prix, ${failed} échecs.`);
if (n === 0) { console.error('Aucune donnée collectée : relevé non enregistré.'); process.exit(1); }
await putSnapshot(day, entries);
const { closeDb } = await import('../lib/db.js');
await closeDb();
console.log(`Relevé du ${day} enregistré.`);
