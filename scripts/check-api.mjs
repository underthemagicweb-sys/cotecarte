// À lancer une fois chez vous : vérifie chaque langue de bout en bout contre la vraie API TCGdex.
//   npm run check:api
// Contrôle : liste des séries, exclusion TCG Pocket, cartes avec prix Cardmarket, images (HEAD),
// recherche par nom et pagination. Teste aussi des variantes (pt-br, zh-cn) pour choisir en connaissance de cause.
import { LANGS, ALTERNATES } from '../lib/langs.js';
import { recentSets, getCard, searchCards, getPocketSetIds, listSets } from '../lib/tcgdex.js';

const head = async (url) => {
  try { return (await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) })).status; } catch { return 0; }
};

async function checkLang(code) {
  const sets = await listSets(code);
  if (!sets.length) throw new Error('aucune série : code de langue refusé ou données absentes');
  const pocket = await getPocketSetIds(code);
  const recent = await recentSets(code, 3);
  if (!recent.length) throw new Error('aucune série physique récente');
  const set = recent[recent.length - 1];
  const sample = set.cards.slice(0, 10);
  let priced = 0, imaged = 0, first = null;
  for (const c of sample) {
    const card = await getCard(c.id, code);
    if (card?.pricing?.trend != null) priced++;
    if (card?.image) { imaged++; first ||= card; }
  }
  const imgStatus = first ? await head(first.imageLow) : null;
  const term = (first?.name || sample[0]?.id || '').slice(0, 4);
  const found = term.length >= 2 ? await searchCards(term, code, 1) : { cards: [], hasMore: false };
  return `${sets.length} séries (${pocket.length} Pocket exclues), série ${set.id} du ${set.releaseDate}: ` +
    `${priced}/${sample.length} avec prix, ${imaged}/${sample.length} avec image (HEAD ${imgStatus ?? '-'}), ` +
    `recherche « ${term} » : ${found.cards.length} résultat(s)${found.hasMore ? ' + page suivante' : ''}`;
}

let bad = 0;
for (const { code, label } of LANGS) {
  try { console.log(`ok    ${code.padEnd(6)} ${label.padEnd(12)} ${await checkLang(code)}`); }
  catch (e) { bad++; console.log(`ÉCHEC ${code.padEnd(6)} ${label.padEnd(12)} ${e.message}`); }
}
for (const code of ALTERNATES) {
  try { console.log(`info  ${code.padEnd(6)} (variante)    ${await checkLang(code)}`); }
  catch (e) { console.log(`info  ${code.padEnd(6)} (variante)    ${e.message}`); }
}
console.log(bad ? `\n${bad} langue(s) en échec : corrigez lib/langs.js.` : '\nToutes les langues répondent.');
process.exit(bad ? 1 : 0);
